import "server-only";
import { prisma } from "./db";
import type { ChildRow, FamilyContext } from "./access";
import { expandOccurrences, type Occurrence } from "./agenda";
import { pendingAttendance, tracksAttendance } from "./agenda-view";
import { computePatterns, lastDaysRange } from "./patterns";
import { doseKey, isOngoing, slotState, slotsForDay, type SlotState } from "./medications";
import { docStatus, sortByUrgency } from "./documents";
import { DAY_MS, addDays, parseLocalDate, todayKey } from "./dates";
import { childCallName } from "./diary";
import {
  INSIGHTS_ON_HOME,
  PENDING_LOOKBACK_DAYS,
  currentPeriod,
  docsNeedingAttention,
  firstSteps,
  routinesForNow,
  type FirstSteps,
  type NowPeriod,
} from "./home-logic";

/*
 * Consultas da tela inicial. Tudo sai da família/criança validadas por
 * requireActiveChild() (nunca de formulário/URL) e roda em paralelo.
 * Campos cifrados não são lidos aqui: a ficha só é conferida como
 * "preenchida ou não" e nenhum texto sensível vai para a tela inicial.
 */

/** Limites de segurança (uma família usa bem menos). */
const EVENTS_CAP = 500;
const LOGS_CAP = 3000;

const eventSelect = {
  id: true,
  title: true,
  type: true,
  startsAt: true,
  durationMin: true,
  allDay: true,
  recurrence: true,
  recurrenceUntil: true,
  deletedAt: true,
  location: true,
  child: { select: { name: true, nickname: true, emoji: true, color: true } },
  contact: { select: { name: true } },
} as const;

export type HomeEvent = {
  id: string;
  title: string;
  type: string;
  startsAt: Date;
  durationMin: number | null;
  allDay: boolean;
  recurrence: string;
  recurrenceUntil: Date | null;
  deletedAt: Date | null;
  location: string | null;
  child: { name: string; nickname: string | null; emoji: string; color: string } | null;
  contact: { name: string } | null;
};

export type HomeOccurrence = Occurrence<HomeEvent>;

export type HomeDose = {
  key: string;
  medicationId: string;
  name: string;
  dosage: string;
  time: string;
  state: SlotState;
  marked: boolean;
};

export type HomeRoutine = { id: string; title: string; emoji: string; kind: string; period: string; stepCount: number };

export type HomeData = {
  now: Date;
  today: string;
  childName: string;
  /** Compromissos de hoje (da criança ativa e da família toda). */
  todayOccurrences: HomeOccurrence[];
  /** Presença registrada por chave de ocorrência (hoje e dias recentes). */
  attendance: Map<string, string>;
  /** Ocorrências passadas recentes sem presença (só para quem edita). */
  pending: HomeOccurrence[];
  meds: { doses: HomeDose[]; recorded: number; total: number; ongoing: number } | null;
  routines: { period: NowPeriod; total: number; forNow: HomeRoutine[] };
  week: { logs: number; crises: number; previousCrises: number; achievements: number; insights: string[]; hasLogs: boolean };
  alerts: {
    docs: { expired: number; soon: number; first: { title: string; label: string } } | null;
    pendingQuestions: number;
    showCheckin: boolean;
  };
  firstSteps: FirstSteps;
  saved: { id: string; type: string } | null;
};

export async function loadHomeData(
  ctx: FamilyContext,
  child: ChildRow,
  opts: { savedId?: string | null; now?: Date } = {}
): Promise<HomeData> {
  const now = opts.now ?? new Date();
  const today = todayKey(now);
  const todayStart = parseLocalDate(today);
  const tomorrow = addDays(todayStart, 1);
  const pastFrom = addDays(todayStart, -PENDING_LOOKBACK_DAYS);
  const week = lastDaysRange(7, now);
  const prevFrom = addDays(week.from, -7);
  const familyId = ctx.family.id;
  const childOfFamily = { childId: child.id, child: { familyId } };

  const [
    events,
    attendanceRows,
    meds,
    doses,
    routines,
    logs,
    docs,
    pendingQuestions,
    checkinToday,
    anyEvent,
    anyLog,
    anyRoutine,
    memberCount,
    inviteCount,
    saved,
  ] = await Promise.all([
    // Compromissos que podem ter ocorrência entre 14 dias atrás e o fim de hoje.
    prisma.event.findMany({
      where: {
        familyId,
        deletedAt: null,
        startsAt: { lt: tomorrow },
        AND: [
          { OR: [{ childId: child.id }, { childId: null }] },
          {
            OR: [
              { recurrence: "NONE", startsAt: { gte: pastFrom } },
              {
                recurrence: { not: "NONE" },
                OR: [{ recurrenceUntil: null }, { recurrenceUntil: { gte: new Date(pastFrom.getTime() - DAY_MS) } }],
              },
            ],
          },
        ],
      },
      select: eventSelect,
      orderBy: { startsAt: "asc" },
      take: EVENTS_CAP,
    }),
    prisma.eventAttendance.findMany({
      where: {
        occurrenceAt: { gte: pastFrom, lt: tomorrow },
        event: { familyId, deletedAt: null, OR: [{ childId: child.id }, { childId: null }] },
      },
      select: { eventId: true, occurrenceAt: true, status: true },
      take: EVENTS_CAP * 4,
    }),
    // Remédios que podem ter horário hoje (ativos, ou encerrados com fim a partir de hoje).
    prisma.medication.findMany({
      where: { ...childOfFamily, OR: [{ active: true }, { endDate: { gte: todayStart } }] },
      select: { id: true, name: true, dosage: true, times: true, active: true, startDate: true, endDate: true },
      orderBy: { name: "asc" },
      take: 100,
    }),
    prisma.medicationDose.findMany({
      where: { medication: childOfFamily, scheduledAt: { gte: todayStart, lt: tomorrow } },
      select: { medicationId: true, scheduledAt: true, status: true },
      take: 1000,
    }),
    prisma.routine.findMany({
      where: childOfFamily,
      select: { id: true, title: true, emoji: true, kind: true, period: true, _count: { select: { steps: true } } },
      take: 200,
    }),
    // Diário das duas últimas semanas (esta e a anterior), sem campos cifrados.
    prisma.logEntry.findMany({
      where: { ...childOfFamily, occurredAt: { gte: prevFrom, lt: week.to } },
      select: {
        type: true,
        occurredAt: true,
        mood: true,
        intensity: true,
        durationMin: true,
        triggers: true,
        helped: true,
        location: true,
        sleepStart: true,
        sleepEnd: true,
        wakings: true,
        sleepQuality: true,
        foodStatus: true,
        healthTags: true,
      },
      orderBy: { occurredAt: "asc" },
      take: LOGS_CAP,
    }),
    // Todos os documentos (poucos por criança): um vencido some se outro do mesmo tipo, mais novo, ainda vale.
    prisma.childDocument.findMany({
      where: childOfFamily,
      select: { kind: true, title: true, expiresAt: true, issuedAt: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 500,
    }),
    prisma.question.count({ where: { ...childOfFamily, answeredAt: null } }),
    // Cuidar de mim é pessoal: sempre do próprio usuário.
    prisma.selfCareCheckin.findFirst({ where: { userId: ctx.user.id, createdAt: { gte: todayStart } }, select: { id: true } }),
    // Primeiros passos
    prisma.event.findFirst({ where: { familyId, deletedAt: null }, select: { id: true } }),
    prisma.logEntry.findFirst({ where: { child: { familyId } }, select: { id: true } }),
    prisma.routine.findFirst({ where: { child: { familyId } }, select: { id: true } }),
    prisma.membership.count({ where: { familyId } }),
    prisma.invite.count({ where: { familyId } }),
    opts.savedId
      ? prisma.logEntry.findFirst({ where: { id: opts.savedId, ...childOfFamily }, select: { id: true, type: true } })
      : Promise.resolve(null),
  ]);

  // ── Agenda ──
  const attendance = new Map(attendanceRows.map((r) => [`${r.eventId}:${r.occurrenceAt.toISOString()}`, r.status]));
  const todayOccurrences = expandOccurrences(events, todayStart, tomorrow);
  const pending = ctx.canEdit
    ? pendingAttendance(
        expandOccurrences(
          events.filter((e) => tracksAttendance(e.type)),
          pastFrom,
          now
        ),
        new Set(attendance.keys()),
        now
      )
    : [];

  // ── Remédios ──
  const slots = slotsForDay(meds, today);
  const doseStatus = new Map(doses.map((d) => [doseKey(d.medicationId, d.scheduledAt), d.status]));
  const homeDoses: HomeDose[] = slots.map((s) => {
    const status = doseStatus.get(s.key);
    return {
      key: s.key,
      medicationId: s.medication.id,
      name: s.medication.name,
      dosage: s.medication.dosage,
      time: s.time,
      state: slotState(s.scheduledAt, status, now),
      marked: status === "DADA" || status === "PULADA",
    };
  });
  const ongoing = meds.filter((m) => isOngoing(m, today)).length;
  const medsData =
    homeDoses.length > 0 || ongoing > 0
      ? { doses: homeDoses, recorded: homeDoses.filter((d) => d.marked).length, total: homeDoses.length, ongoing }
      : null;

  // ── Rotinas ──
  const period = currentPeriod(now);
  const routineRows: HomeRoutine[] = routines
    .filter((r) => r._count.steps > 0)
    .map((r) => ({ id: r.id, title: r.title, emoji: r.emoji, kind: r.kind, period: r.period, stepCount: r._count.steps }));

  // ── Esta semana ──
  const current = computePatterns(logs, week.from, week.to);
  const previousCrises = logs.filter((l) => l.type === "CRISE" && l.occurredAt >= prevFrom && l.occurredAt < week.from).length;

  // ── Alertas ──
  const attention = sortByUrgency(docsNeedingAttention(docs, now), now);
  let docsAlert: HomeData["alerts"]["docs"] = null;
  if (attention.length > 0) {
    const statuses = attention.map((d) => docStatus(d.expiresAt, now));
    const first = attention[0];
    docsAlert = {
      expired: statuses.filter((s) => s.kind === "VENCIDO").length,
      soon: statuses.filter((s) => s.kind === "VENCE_EM_BREVE").length,
      first: { title: first.title, label: statuses[0].kind === "VENCIDO" ? statuses[0].detail : statuses[0].label },
    };
  }

  const childName = childCallName(child);

  return {
    now,
    today,
    childName,
    todayOccurrences,
    attendance,
    pending,
    meds: medsData,
    routines: { period, total: routineRows.length, forNow: routinesForNow(routineRows, period) },
    week: {
      logs: current.totals.logs,
      crises: current.totals.crises,
      previousCrises,
      achievements: current.totals.achievements,
      insights: current.insights.slice(0, INSIGHTS_ON_HOME),
      hasLogs: logs.length > 0,
    },
    alerts: {
      docs: docsAlert,
      pendingQuestions,
      // Convite gentil só para quem cuida no dia a dia (quem só visualiza costuma ser profissional).
      showCheckin: ctx.canEdit && !checkinToday,
    },
    firstSteps: firstSteps(
      {
        profileFilled: Boolean(child.likes || child.calming),
        hasEvent: Boolean(anyEvent),
        hasLog: Boolean(anyLog),
        hasRoutine: Boolean(anyRoutine),
        invitedSomeone: memberCount > 1 || inviteCount > 0,
        hasRecoveryCode: Boolean(ctx.user.recoveryCodeHash),
        totpEnabled: ctx.user.totpEnabled,
      },
      { canEdit: ctx.canEdit, childName }
    ),
    saved,
  };
}
