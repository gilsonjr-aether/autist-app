/*
 * Regras puras de medicação (testadas em medications.test.ts).
 *
 * O Caminho Azul só REGISTRA o que foi prescrito por um profissional:
 * horários previstos e se cada dose foi dada. Nunca sugere, ajusta nem
 * suspende remédio.
 *
 * Datas: `startDate`/`endDate` guardam o início do dia em Brasília; os dias
 * são comparados pela chave local "YYYY-MM-DD" (src/lib/dates.ts).
 *
 * Remédio encerrado (`active = false`): continua valendo até `endDate`
 * (a action de encerrar grava o dia de hoje), para que o histórico e a
 * adesão dos dias em que ele foi usado continuem certos. Encerrado sem
 * `endDate` não tem nenhum horário previsto.
 */

import { addDays, parseLocalDate, parseLocalDateTime, toLocalDateInput } from "./dates";

export const MED_PRESCRIBED_NOTICE =
  "Registre só o que foi prescrito por profissional. O app não indica, ajusta nem suspende remédios.";

/** Limite de horários por remédio (o formulário não deixa passar disso). */
export const MAX_TIMES = 12;

/** Quantos dias para trás dá para marcar uma dose esquecida. */
export const DOSE_BACKFILL_DAYS = 30;

/** Janela (minutos) em que a dose aparece como "Está na hora". */
export const DUE_WINDOW_MIN = 30;

export type MedicationLike = {
  id: string;
  times: readonly string[];
  active: boolean;
  startDate: Date | null;
  endDate: Date | null;
};

export type DoseLike = { medicationId: string; scheduledAt: Date; status: string };

export type DoseStatus = "DADA" | "PULADA";

/* ───────────── Horários ───────────── */

/** "8:00", "08:00", "08:00:00" → "08:00". Inválido → null. */
export function normalizeTime(raw: string): string | null {
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(raw.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

/** Horários válidos, sem repetição, em ordem. */
export function sortTimes(list: readonly string[]): string[] {
  const out = new Set<string>();
  for (const t of list) {
    const n = normalizeTime(t);
    if (n) out.add(n);
  }
  return [...out].sort();
}

/** "08:00 · 20:00" ou "Sem horário fixo". */
export function timesLabel(times: readonly string[]): string {
  const list = sortTimes(times);
  return list.length ? list.join(" · ") : "Sem horário fixo";
}

/* ───────────── Dias ───────────── */

/** O remédio está valendo neste dia (chave local "YYYY-MM-DD")? */
export function isScheduledOn(med: MedicationLike, dayKey: string): boolean {
  if (!med.active && !med.endDate) return false;
  if (med.startDate && dayKey < toLocalDateInput(med.startDate)) return false;
  if (med.endDate && dayKey > toLocalDateInput(med.endDate)) return false;
  return true;
}

/**
 * Em uso: ativo e sem fim, ou com fim hoje/depois (inclui o que ainda vai
 * começar). Encerrado ou com fim que já passou vai para "Encerradas".
 */
export function isOngoing(med: { active: boolean; endDate: Date | null }, todayKeyStr: string): boolean {
  return med.active && (!med.endDate || toLocalDateInput(med.endDate) >= todayKeyStr);
}

/** Horários previstos do remédio neste dia ("HH:MM", em ordem). */
export function dosesForDay(med: MedicationLike, dayKey: string): string[] {
  return isScheduledOn(med, dayKey) ? sortTimes(med.times) : [];
}

/** Dias locais de `fromKey` até `toKey` (inclusive). Limite de segurança: 400 dias. */
export function dayKeysBetween(fromKey: string, toKey: string, max = 400): string[] {
  const out: string[] = [];
  if (fromKey > toKey) return out;
  let d = parseLocalDate(fromKey);
  for (let i = 0; i < max; i++) {
    const key = toLocalDateInput(d);
    if (key > toKey) break;
    out.push(key);
    d = addDays(d, 1);
  }
  return out;
}

/** Chave única de uma dose (igual à restrição única do banco). */
export function doseKey(medicationId: string, scheduledAt: Date): string {
  return `${medicationId}:${scheduledAt.toISOString()}`;
}

export function doseMap(doses: readonly DoseLike[]): Map<string, string> {
  return new Map(doses.map((d) => [doseKey(d.medicationId, d.scheduledAt), d.status]));
}

export type Slot<M extends MedicationLike> = {
  medication: M;
  dayKey: string;
  time: string;
  scheduledAt: Date;
  key: string;
};

/** Todas as doses previstas de um dia, em ordem de horário. */
export function slotsForDay<M extends MedicationLike>(meds: readonly M[], dayKey: string): Slot<M>[] {
  const out: Slot<M>[] = [];
  for (const medication of meds) {
    for (const time of dosesForDay(medication, dayKey)) {
      const scheduledAt = parseLocalDateTime(dayKey, time);
      out.push({ medication, dayKey, time, scheduledAt, key: doseKey(medication.id, scheduledAt) });
    }
  }
  // sort é estável: no mesmo horário, mantém a ordem dos remédios
  return out.sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
}

/** O horário pertence mesmo a este remédio neste dia? (valida o que vem do formulário) */
export function isRealSlot(med: MedicationLike, dayKey: string, time: string): boolean {
  const t = normalizeTime(time);
  return t !== null && dosesForDay(med, dayKey).includes(t);
}

/* ───────────── Adesão ───────────── */

export type Adherence = {
  /** Doses previstas no período (que já chegaram ou já foram marcadas). */
  expected: number;
  /** Marcadas como dadas. */
  given: number;
  /** Marcadas como "não foi dada". */
  skipped: number;
  /** Previstas sem nenhuma marcação. */
  missing: number;
  /** % de doses dadas sobre as previstas (null quando não há doses previstas). */
  pct: number | null;
};

/**
 * Adesão no período [from, to): dadas ÷ previstas.
 * - Conta só horários em que o remédio estava valendo (início, fim, ativo).
 * - Um horário que ainda não chegou (>= to) só conta se já foi marcado
 *   (ex.: dose dada um pouco antes do horário).
 * - Marcações de horários que não existem mais (horário mudou) são ignoradas.
 */
export function adherence(
  meds: readonly MedicationLike[],
  doses: readonly DoseLike[],
  from: Date,
  to: Date
): Adherence {
  let expected = 0;
  let given = 0;
  let skipped = 0;
  if (to.getTime() > from.getTime()) {
    const byKey = doseMap(doses);
    const days = dayKeysBetween(toLocalDateInput(from), toLocalDateInput(new Date(to.getTime() - 1)));
    for (const day of days) {
      for (const slot of slotsForDay(meds, day)) {
        const at = slot.scheduledAt.getTime();
        if (at < from.getTime()) continue;
        const status = byKey.get(slot.key);
        if (at >= to.getTime() && !status) continue;
        expected++;
        if (status === "DADA") given++;
        else if (status === "PULADA") skipped++;
      }
    }
  }
  return {
    expected,
    given,
    skipped,
    missing: expected - given - skipped,
    pct: expected ? Math.round((given / expected) * 100) : null,
  };
}

/** Tom visual da adesão (sem julgamento: só destaca quando está baixa). */
export function adherenceTone(pct: number | null): "pos" | "warn" | undefined {
  if (pct === null) return undefined;
  if (pct >= 90) return "pos";
  if (pct < 70) return "warn";
  return undefined;
}

/* ───────────── Situação de cada dose ───────────── */

export type SlotState = "DADA" | "PULADA" | "ATRASADA" | "AGORA" | "DEPOIS";

/** Situação de uma dose prevista agora: marcada, na hora, passou do horário ou mais tarde. */
export function slotState(scheduledAt: Date, status: string | null | undefined, now: Date): SlotState {
  if (status === "DADA" || status === "PULADA") return status;
  const diffMin = (now.getTime() - scheduledAt.getTime()) / 60000;
  if (diffMin > DUE_WINDOW_MIN) return "ATRASADA";
  if (diffMin >= -DUE_WINDOW_MIN) return "AGORA";
  return "DEPOIS";
}

export const SLOT_STATE_TEXT: Record<SlotState, { label: string; emoji: string; tone?: "pos" | "warn" | "accent" }> = {
  DADA: { label: "Dada", emoji: "✅", tone: "pos" },
  PULADA: { label: "Não foi dada", emoji: "⏭️" },
  ATRASADA: { label: "Ainda não marcada", emoji: "⏰", tone: "warn" },
  AGORA: { label: "Está na hora", emoji: "🔔", tone: "accent" },
  DEPOIS: { label: "Mais tarde", emoji: "🕒" },
};

/* ───────────── Histórico ───────────── */

export type HistoryDay = {
  dayKey: string;
  slots: { time: string; scheduledAt: Date; status: DoseStatus | null }[];
};

/**
 * Histórico de um remédio, do dia mais recente para o mais antigo, entre
 * `fromKey` e `toKey`. Horários que ainda não chegaram (depois de `now`)
 * só aparecem se já foram marcados. Dias sem nenhum horário são omitidos.
 */
export function doseHistory(
  med: MedicationLike,
  doses: readonly DoseLike[],
  fromKey: string,
  toKey: string,
  now: Date
): HistoryDay[] {
  const byKey = doseMap(doses);
  const out: HistoryDay[] = [];
  for (const day of dayKeysBetween(fromKey, toKey).reverse()) {
    const slots = slotsForDay([med], day)
      .map((s) => {
        const st = byKey.get(s.key);
        const status: DoseStatus | null = st === "DADA" || st === "PULADA" ? st : null;
        return { time: s.time, scheduledAt: s.scheduledAt, status };
      })
      .filter((s) => s.status !== null || s.scheduledAt.getTime() <= now.getTime());
    if (slots.length) out.push({ dayKey: day, slots });
  }
  return out;
}

/** Dia de início para mostrar histórico/adesão: não antes do início do remédio. */
export function clampFromKey(fromKey: string, startDate: Date | null): string {
  if (!startDate) return fromKey;
  const start = toLocalDateInput(startDate);
  return start > fromKey ? start : fromKey;
}

/**
 * Datas ao encerrar: o remédio vale até hoje (ou até o fim já marcado, se
 * for antes). Devolve o novo `endDate` (início do dia local).
 */
export function endDateOnStop(currentEnd: Date | null, todayKeyStr: string): Date {
  if (currentEnd && toLocalDateInput(currentEnd) <= todayKeyStr) return parseLocalDate(toLocalDateInput(currentEnd));
  return parseLocalDate(todayKeyStr);
}

/**
 * Datas ao reativar: limpa o fim. Se o remédio tinha parado antes de hoje,
 * recomeça a contar hoje (os dias parados não contam como dose esquecida).
 */
export function datesOnResume(
  med: { startDate: Date | null; endDate: Date | null },
  todayKeyStr: string
): { startDate: Date | null; endDate: null } {
  if (med.endDate && toLocalDateInput(med.endDate) < todayKeyStr) {
    return { startDate: parseLocalDate(todayKeyStr), endDate: null };
  }
  return { startDate: med.startDate, endDate: null };
}
