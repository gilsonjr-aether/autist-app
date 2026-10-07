import "server-only";
import { prisma } from "./db";
import { decryptOpt, sha256 } from "./crypto";
import { computePatterns, sleepHours } from "./patterns";
import { expandOccurrences } from "./agenda";
import { tracksAttendance } from "./agenda-view";
import { childCallName, mergeConquests } from "./diary";
import { COMMUNICATION, DIAGNOSIS_STATUS, SUPPORT_LEVELS, labelOf, optionOf } from "./constants";
import { addDays, ageInMonths, ageLabel, toLocalDateInput, todayKey } from "./dates";
import {
  REPORT_MAX_CRISES,
  REPORT_MAX_NOTES,
  attendanceByType,
  cleanTimes,
  combineAdherence,
  isWellFormedToken,
  medicationAdherence,
  medicationInEffectDuring,
  shareLinkStatus,
  type ReportAbsence,
  type FamilyNames,
  type ReportChild,
  type ReportConquest,
  type ReportCrisis,
  type ReportData,
  type ReportFood,
  type ReportMedication,
  type ReportNote,
  type ReportSleepNight,
} from "./report-utils";

/*
 * Leitura de tudo o que entra no relatório de um período. Quem chama JÁ
 * validou o acesso (requireActiveChild/requireChild ou link compartilhado
 * válido); aqui toda consulta continua filtrada pelo childId recebido.
 * Os campos cifrados são decifrados só em memória, para a tela.
 */

export type { ReportData } from "./report-utils";

/** Tipos de registro cujas anotações aparecem na seção "Anotações". */
const NOTE_TYPES = new Set(["NOTA", "HUMOR", "ALIMENTACAO"]);

function childHeader(
  child: {
    name: string;
    nickname: string | null;
    emoji: string;
    birthDate: Date | null;
    diagnosisStatus: string;
    diagnosisDate: Date | null;
    supportLevel: string | null;
    communication: string | null;
  },
  now: Date
): ReportChild {
  const birth = child.birthDate && child.birthDate.getTime() <= now.getTime() ? child.birthDate : null;
  const months = birth ? ageInMonths(birth, now) : null;
  const since =
    child.diagnosisStatus === "DIAGNOSTICADO" && child.diagnosisDate
      ? (() => {
          const k = toLocalDateInput(child.diagnosisDate);
          return `${k.slice(5, 7)}/${k.slice(0, 4)}`;
        })()
      : null;
  return {
    name: child.name,
    callName: childCallName(child),
    emoji: child.emoji,
    ageText: months === null ? null : months < 1 ? "Menos de 1 mês" : ageLabel(birth!, now) || null,
    ageYears: months === null ? null : Math.floor(months / 12),
    diagnosisLabel: labelOf(DIAGNOSIS_STATUS, child.diagnosisStatus, "Não informado"),
    diagnosisSince: since,
    supportLevelLabel: child.supportLevel && child.supportLevel !== "NAO_SEI" ? (optionOf(SUPPORT_LEVELS, child.supportLevel)?.label ?? null) : null,
    communicationLabel: child.communication ? (optionOf(COMMUNICATION, child.communication)?.label ?? null) : null,
  };
}

/**
 * Tudo do período [from, to) para o relatório: registros do diário
 * (decifrados), padrões, marcos, seletividade alimentar, remédios e adesão,
 * presença em terapias e perguntas pendentes.
 */
export async function loadReportData(childId: string, from: Date, to: Date, now: Date = new Date()): Promise<ReportData> {
  const child = await prisma.child.findUnique({ where: { id: childId } });
  if (!child) throw new Error("Criança não encontrada para o relatório.");

  const [logs, milestones, foodItems, meds, doses, events, attendance, questions] = await Promise.all([
    prisma.logEntry.findMany({
      where: { childId: child.id, occurredAt: { gte: from, lt: to } },
      orderBy: { occurredAt: "asc" },
      take: 5000,
    }),
    prisma.milestone.findMany({
      where: { childId: child.id, achievedAt: { gte: from, lt: to } },
      orderBy: { achievedAt: "desc" },
      take: 300,
    }),
    prisma.foodItem.findMany({ where: { childId: child.id }, orderBy: { name: "asc" }, take: 500 }),
    prisma.medication.findMany({
      where: { childId: child.id, OR: [{ active: true }, { endDate: { gte: addDays(from, -1) } }] },
      orderBy: { name: "asc" },
      take: 100,
    }),
    prisma.medicationDose.findMany({
      where: { medication: { childId: child.id }, scheduledAt: { gte: from, lt: to } },
      select: { medicationId: true, scheduledAt: true, status: true },
      take: 20000,
    }),
    prisma.event.findMany({
      where: {
        childId: child.id,
        deletedAt: null,
        startsAt: { lt: to },
        OR: [
          { recurrence: "NONE", startsAt: { gte: from } },
          { recurrence: { not: "NONE" }, OR: [{ recurrenceUntil: null }, { recurrenceUntil: { gte: addDays(from, -1) } }] },
        ],
      },
      select: {
        id: true,
        title: true,
        type: true,
        startsAt: true,
        durationMin: true,
        allDay: true,
        recurrence: true,
        recurrenceUntil: true,
        deletedAt: true,
      },
      take: 500,
    }),
    prisma.eventAttendance.findMany({
      where: { occurrenceAt: { gte: from, lt: to }, event: { childId: child.id, deletedAt: null } },
      select: {
        eventId: true,
        occurrenceAt: true,
        status: true,
        event: { select: { title: true, type: true, allDay: true } },
      },
      orderBy: { occurrenceAt: "desc" },
      take: 5000,
    }),
    // Só as perguntas anotadas no período: o link para a escola não mostra
    // dúvidas antigas feitas a outro profissional.
    prisma.question.findMany({
      where: { childId: child.id, answeredAt: null, createdAt: { gte: from, lt: to } },
      orderBy: { createdAt: "asc" },
      take: 100,
    }),
  ]);

  const patterns = computePatterns(logs, from, to);
  const byNewest = [...logs].sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());

  // Crises (com antes/durante/depois decifrados)
  const crisisLogs = byNewest.filter((l) => l.type === "CRISE");
  const crises: ReportCrisis[] = crisisLogs.slice(0, REPORT_MAX_CRISES).map((l) => ({
    id: l.id,
    at: l.occurredAt,
    intensity: l.intensity,
    durationMin: l.durationMin,
    location: l.location,
    triggers: l.triggers,
    helped: l.helped,
    antecedent: decryptOpt(l.antecedent),
    behavior: decryptOpt(l.behavior),
    consequence: decryptOpt(l.consequence),
    note: decryptOpt(l.note),
  }));

  // Sono, noite a noite (dia do despertar)
  const sleep: ReportSleepNight[] = logs
    .filter((l) => l.type === "SONO")
    .map((l) => ({
      id: l.id,
      day: toLocalDateInput(l.sleepEnd ?? l.occurredAt),
      start: l.sleepStart,
      end: l.sleepEnd,
      hours: sleepHours(l),
      wakings: l.wakings,
      quality: l.sleepQuality,
      note: decryptOpt(l.note),
    }))
    .sort((a, b) => a.day.localeCompare(b.day) || (a.start?.getTime() ?? 0) - (b.start?.getTime() ?? 0));

  // Alimentação
  const foodLogs = logs.filter((l) => l.type === "ALIMENTACAO");
  const status = { BEM: 0, POUCO: 0, RECUSOU: 0 };
  const eatenMap = new Map<string, { name: string; count: number }>();
  for (const l of foodLogs) {
    if (l.foodStatus === "BEM" || l.foodStatus === "POUCO" || l.foodStatus === "RECUSOU") status[l.foodStatus]++;
    for (const f of l.foods) {
      const k = f.trim().toLocaleLowerCase("pt-BR");
      if (!k) continue;
      const cur = eatenMap.get(k);
      if (cur) cur.count++;
      else eatenMap.set(k, { name: f.trim(), count: 1 });
    }
  }
  const byName = (a: string, b: string) => a.localeCompare(b, "pt-BR");
  const food: ReportFood = {
    logs: status.BEM + status.POUCO + status.RECUSOU,
    status,
    eaten: [...eatenMap.values()].sort((a, b) => b.count - a.count || byName(a.name, b.name)).slice(0, 15),
    accepted: foodItems.filter((f) => f.status === "ACEITA").map((f) => f.name).sort(byName),
    trying: foodItems
      .filter((f) => f.status === "EM_TESTE")
      .map((f) => ({ name: f.name, tries: f.tries }))
      .sort((a, b) => byName(a.name, b.name)),
    refused: foodItems.filter((f) => f.status === "RECUSA").map((f) => f.name).sort(byName),
  };

  // Saúde
  const health = byNewest
    .filter((l) => l.type === "SAUDE")
    .map((l) => ({ id: l.id, at: l.occurredAt, tags: l.healthTags, note: decryptOpt(l.note) }));

  // Medicações valendo no período + adesão
  const today = todayKey(now);
  const medications: ReportMedication[] = meds
    .filter((m) => medicationInEffectDuring(m, from, to))
    .map((m) => ({
      id: m.id,
      name: m.name,
      dosage: m.dosage,
      times: cleanTimes(m.times),
      prescriber: m.prescriber,
      endedOn: m.endDate && (!m.active || toLocalDateInput(m.endDate) < today) ? m.endDate : null,
      adherence: medicationAdherence(m, doses, from, to, now),
    }));
  const adherence = combineAdherence(medications.map((m) => m.adherence));

  // Terapias e consultas: anotações de presença + datas que passaram sem anotação
  const until = new Date(Math.min(to.getTime(), now.getTime()));
  const recordedKeys = new Set(attendance.map((a) => `${a.eventId}:${a.occurrenceAt.toISOString()}`));
  const pastOccurrences =
    until.getTime() > from.getTime()
      ? expandOccurrences(events, from, until).filter(
          (o) => tracksAttendance(o.event.type) && o.end.getTime() <= now.getTime() && !recordedKeys.has(o.key)
        )
      : [];
  const tracked = attendance.filter((a) => tracksAttendance(a.event.type));
  const therapies = attendanceByType([
    ...tracked.map((a) => ({ type: a.event.type, status: a.status })),
    ...pastOccurrences.map((o) => ({ type: o.event.type, status: null })),
  ]);
  const absences: ReportAbsence[] = tracked
    .filter((a) => a.status === "FALTA")
    .map((a) => ({
      key: `${a.eventId}:${a.occurrenceAt.toISOString()}`,
      at: a.occurrenceAt,
      title: a.event.title,
      type: a.event.type,
      allDay: a.event.allDay,
    }));

  // Conquistas: marcos + registros de conquista (sem repetir)
  const conquests: ReportConquest[] = mergeConquests(
    milestones.map((m) => ({
      id: m.id,
      achievedAt: m.achievedAt,
      title: m.title,
      area: m.area,
      note: decryptOpt(m.note),
      logId: m.logId,
    })),
    byNewest
      .filter((l) => l.type === "CONQUISTA")
      .map((l) => ({ id: l.id, occurredAt: l.occurredAt, note: decryptOpt(l.note), authorId: null }))
  ).map((c) =>
    c.kind === "milestone"
      ? { key: `m:${c.id}`, at: c.at, title: c.title, area: c.area, note: c.note }
      : { key: `l:${c.id}`, at: c.at, title: null, area: null, note: c.note }
  );

  // Perguntas pendentes anotadas no período
  const pendingQuestions = questions
    .map((q) => ({ id: q.id, text: decryptOpt(q.text)?.trim() ?? "", forKind: q.forKind, createdAt: q.createdAt }))
    .filter((q) => q.text);

  // Anotações
  const allNotes: ReportNote[] = [];
  for (const l of byNewest) {
    if (!NOTE_TYPES.has(l.type) || !l.note) continue;
    const text = decryptOpt(l.note)?.trim();
    if (text) allNotes.push({ id: l.id, at: l.occurredAt, type: l.type, text });
  }

  return {
    generatedAt: now,
    from,
    to,
    lastDay: addDays(to, -1),
    days: patterns.days,
    child: childHeader(child, now),
    patterns,
    crises,
    crisesTotal: crisisLogs.length,
    sleep,
    food,
    health,
    medications,
    adherence,
    therapies,
    absences,
    conquests,
    questions: pendingQuestions,
    notes: allNotes.slice(0, REPORT_MAX_NOTES),
    notesTotal: allNotes.length,
  };
}

/**
 * Nomes ligados à família, só para APAGÁ-LOS dos textos enviados à IA (nunca
 * são enviados): equipe/rede de apoio, membros e TODAS as crianças da família
 * (inclusive irmãos e cadastros arquivados), com apelidos.
 */
export async function loadPeopleNames(familyId: string): Promise<FamilyNames> {
  const [contacts, members, children] = await Promise.all([
    prisma.contact.findMany({ where: { familyId }, select: { name: true }, take: 300 }),
    prisma.membership.findMany({ where: { familyId }, select: { user: { select: { name: true } } }, take: 100 }),
    prisma.child.findMany({ where: { familyId }, select: { name: true, nickname: true }, take: 100 }),
  ]);
  return {
    people: [...contacts.map((c) => c.name), ...members.map((m) => m.user.name)].filter(Boolean),
    children: children.filter((c) => c.name?.trim() || c.nickname?.trim()),
  };
}

/**
 * Link compartilhado válido para o token (nem expirado, nem cancelado, e a
 * criança não foi arquivada). Só o hash do token é consultado.
 */
export async function findValidShareLink(token: string, now: Date = new Date()) {
  if (!isWellFormedToken(token)) return null;
  const link = await prisma.shareLink.findUnique({
    where: { tokenHash: sha256(token) },
    include: { child: { select: { id: true, archivedAt: true } } },
  });
  if (!link || link.child.archivedAt || shareLinkStatus(link, now) !== "ATIVO") return null;
  return link;
}

/** Conta uma visualização do link (falha aqui não impede a leitura). */
export async function registerShareView(linkId: string): Promise<void> {
  try {
    await prisma.shareLink.update({
      where: { id: linkId },
      data: { viewCount: { increment: 1 }, lastViewedAt: new Date() },
    });
  } catch {
    console.error("Não foi possível registrar a visualização do link compartilhado.");
  }
}
