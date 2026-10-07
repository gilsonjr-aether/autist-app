import "server-only";
import { prisma } from "@/lib/db";
import { DAY_MS } from "@/lib/dates";
import { CONTACT_KINDS, optionOf } from "@/lib/constants";

/*
 * Consultas da Agenda. Todas recebem o familyId vindo de requireFamily()/
 * requireActiveChild() — nunca de formulário/URL.
 */

/** Quem aparece: só a criança ativa (+ eventos da família) ou todas as crianças. */
export type ChildScope = { childId: string } | "all";

const eventInclude = {
  child: { select: { id: true, name: true, nickname: true, emoji: true, color: true, archivedAt: true } },
  contact: { select: { id: true, name: true, kind: true, phone: true } },
} as const;

function scopeWhere(scope: ChildScope) {
  return scope === "all"
    ? { OR: [{ childId: null }, { child: { archivedAt: null } }] }
    : { OR: [{ childId: scope.childId }, { childId: null }] };
}

/**
 * Compromissos que podem ter ocorrência em [from, to): únicos dentro do
 * intervalo e séries que começaram antes de `to` e não terminaram antes de `from`.
 */
export async function loadEventsInRange(familyId: string, scope: ChildScope, from: Date, to: Date) {
  return prisma.event.findMany({
    where: {
      familyId,
      deletedAt: null,
      startsAt: { lt: to },
      AND: [
        scopeWhere(scope),
        {
          OR: [
            { recurrence: "NONE", startsAt: { gte: from } },
            {
              recurrence: { not: "NONE" },
              OR: [{ recurrenceUntil: null }, { recurrenceUntil: { gte: new Date(from.getTime() - DAY_MS) } }],
            },
          ],
        },
      ],
    },
    include: eventInclude,
    orderBy: { startsAt: "asc" },
  });
}

export type AgendaEvent = Awaited<ReturnType<typeof loadEventsInRange>>[number];

/** Séries que ainda se repetem (para o quadro "Compromissos fixos"). */
export async function loadActiveSeries(familyId: string, scope: ChildScope, today: Date) {
  return prisma.event.findMany({
    where: {
      familyId,
      deletedAt: null,
      recurrence: { not: "NONE" },
      AND: [scopeWhere(scope), { OR: [{ recurrenceUntil: null }, { recurrenceUntil: { gte: today } }] }],
    },
    include: eventInclude,
    orderBy: { startsAt: "asc" },
    take: 50,
  });
}

/** Presenças registradas destes compromissos no intervalo, por chave de ocorrência. */
export async function loadAttendanceMap(eventIds: string[], from: Date, to: Date): Promise<Map<string, string>> {
  if (eventIds.length === 0) return new Map();
  const rows = await prisma.eventAttendance.findMany({
    where: { eventId: { in: eventIds }, occurrenceAt: { gte: from, lt: to } },
    select: { eventId: true, occurrenceAt: true, status: true },
  });
  return new Map(rows.map((r) => [`${r.eventId}:${r.occurrenceAt.toISOString()}`, r.status]));
}

/** Profissionais/contatos da família para o <select> do formulário. */
export async function loadContactOptions(familyId: string) {
  const rows = await prisma.contact.findMany({
    where: { familyId },
    select: { id: true, name: true, kind: true },
    orderBy: { name: "asc" },
    take: 300,
  });
  return rows.map((c) => {
    const kind = optionOf(CONTACT_KINDS, c.kind);
    return { id: c.id, label: kind ? `${c.name} · ${kind.label}` : c.name, emoji: kind?.emoji ?? "📇" };
  });
}

/** Quantos compromissos a família tem (para o estado vazio da agenda). */
export async function countFamilyEvents(familyId: string): Promise<number> {
  return prisma.event.count({ where: { familyId, deletedAt: null } });
}

/**
 * Histórico de presença de UM compromisso. Chame só com o id de um evento
 * já validado por loadFamilyEvent (que filtra pela família).
 */
export async function loadAttendanceHistory(event: { id: string; familyId: string }) {
  return prisma.eventAttendance.findMany({
    where: { eventId: event.id, event: { familyId: event.familyId } },
    select: { occurrenceAt: true, status: true },
    orderBy: { occurrenceAt: "desc" },
    take: 1000,
  });
}

/** Um compromisso da família (nunca busque só por id). */
export async function loadFamilyEvent(familyId: string, id: string) {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
  return prisma.event.findFirst({ where: { id, familyId, deletedAt: null }, include: eventInclude });
}

export type FamilyEvent = NonNullable<Awaited<ReturnType<typeof loadFamilyEvent>>>;
