/*
 * Agenda: expansão de eventos recorrentes em ocorrências concretas.
 * Funções puras (testadas em agenda.test.ts). Fuso: Brasília (UTC−3 fixo),
 * então somar dias em milissegundos preserva o horário local.
 */

import { DAY_MS, parseLocalDateTime, toLocalDateInput, toLocalTimeInput } from "./dates";

export type EventLike = {
  id: string;
  startsAt: Date;
  durationMin: number | null;
  allDay: boolean;
  recurrence: string; // NONE | WEEKLY | BIWEEKLY | MONTHLY
  recurrenceUntil: Date | null;
  deletedAt?: Date | null;
};

export type Occurrence<E extends EventLike> = {
  event: E;
  start: Date;
  end: Date;
  /** Identifica a ocorrência (útil para presença): `${eventId}:${start ISO}` */
  key: string;
};

const DEFAULT_DURATION_MIN = 60;

function makeOcc<E extends EventLike>(event: E, start: Date): Occurrence<E> {
  const dur = event.allDay ? 24 * 60 : (event.durationMin ?? DEFAULT_DURATION_MIN);
  return { event, start, end: new Date(start.getTime() + dur * 60_000), key: `${event.id}:${start.toISOString()}` };
}

/** Soma meses mantendo dia e hora locais. Dias que não existem no mês (31/02) são pulados (null). */
export function addMonthsLocal(d: Date, months: number): Date | null {
  const [y, m, day] = toLocalDateInput(d).split("-").map(Number);
  const total = m - 1 + months;
  const ny = y + Math.floor(total / 12);
  const nm = ((total % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  if (day > lastDay) return null;
  const date = `${ny}-${String(nm + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return parseLocalDateTime(date, toLocalTimeInput(d));
}

/**
 * Todas as ocorrências com início em [from, to), ordenadas por horário.
 * Eventos apagados (deletedAt) são ignorados.
 */
export function expandOccurrences<E extends EventLike>(events: E[], from: Date, to: Date): Occurrence<E>[] {
  const out: Occurrence<E>[] = [];
  for (const ev of events) {
    if (ev.deletedAt) continue;
    const start = ev.startsAt;
    const until = ev.recurrenceUntil ? Math.min(ev.recurrenceUntil.getTime() + DAY_MS - 1, to.getTime()) : to.getTime();
    if (ev.recurrence === "WEEKLY" || ev.recurrence === "BIWEEKLY") {
      const step = (ev.recurrence === "WEEKLY" ? 7 : 14) * DAY_MS;
      let k = Math.max(0, Math.ceil((from.getTime() - start.getTime()) / step));
      for (let t = start.getTime() + k * step; t < until; t = start.getTime() + ++k * step) {
        if (t >= from.getTime()) out.push(makeOcc(ev, new Date(t)));
      }
    } else if (ev.recurrence === "MONTHLY") {
      // pula direto para perto de `from`
      const sy = Number(toLocalDateInput(start).slice(0, 4));
      const sm = Number(toLocalDateInput(start).slice(5, 7));
      const fy = Number(toLocalDateInput(from).slice(0, 4));
      const fm = Number(toLocalDateInput(from).slice(5, 7));
      let i = Math.max(0, (fy - sy) * 12 + (fm - sm) - 1);
      for (let guard = 0; guard < 400; guard++, i++) {
        const occ = addMonthsLocal(start, i);
        if (!occ) continue;
        if (occ.getTime() >= until) break;
        if (occ.getTime() >= from.getTime()) out.push(makeOcc(ev, occ));
      }
    } else if (start >= from && start < to) {
      out.push(makeOcc(ev, start));
    }
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** Agrupa ocorrências por dia local ("YYYY-MM-DD"), mantendo a ordem. */
export function groupByDay<T extends { start: Date }>(items: T[]): { day: string; items: T[] }[] {
  const map = new Map<string, T[]>();
  for (const it of items) {
    const k = toLocalDateInput(it.start);
    const arr = map.get(k);
    if (arr) arr.push(it);
    else map.set(k, [it]);
  }
  return [...map.entries()].map(([day, items]) => ({ day, items }));
}

/** Resumo de presença: quantas aconteceram, faltas etc. */
export function attendanceCounts(rows: { status: string }[]): Record<"REALIZADA" | "FALTA" | "CANCELADA" | "REMARCADA", number> {
  const c = { REALIZADA: 0, FALTA: 0, CANCELADA: 0, REMARCADA: 0 };
  for (const r of rows) if (r.status in c) c[r.status as keyof typeof c]++;
  return c;
}
