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
 *
 * Histórico estável: os horários (`times`) de um registro valem para TODOS
 * os dias dele. Por isso, trocar os horários de um remédio em uso que já
 * tem doses marcadas, ou reativar um remédio que parou antes de hoje, não
 * mexe no registro antigo: ele fica encerrado com os horários de antes e um
 * registro novo começa (ver scheduleChangeDay e resumePlan).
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

/**
 * Minutos depois do horário em que uma dose sem marcação passa a contar
 * como prevista na adesão (igual à janela "Está na hora").
 */
export const DOSE_GRACE_MIN = DUE_WINDOW_MIN;

export type MedicationLike = {
  id: string;
  times: readonly string[];
  active: boolean;
  startDate: Date | null;
  endDate: Date | null;
};

/** Para a adesão: o dia do cadastro no app (antes dele ninguém tinha como marcar). */
export type MedicationForAdherence = MedicationLike & { createdAt: Date };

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
export function isScheduledOn(med: Pick<MedicationLike, "active" | "startDate" | "endDate">, dayKey: string): boolean {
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
  /** Doses previstas no período (que já passaram da folga ou já foram marcadas). */
  expected: number;
  /** Marcadas como dadas. */
  given: number;
  /** Marcadas como "não foi dada". */
  skipped: number;
  /** Previstas sem nenhuma marcação (não quer dizer que não foram dadas). */
  unmarked: number;
  /** % de doses dadas sobre as previstas (null quando não há doses previstas). */
  pct: number | null;
};

function finishAdherence(expected: number, given: number, skipped: number): Adherence {
  return {
    expected,
    given,
    skipped,
    unmarked: Math.max(0, expected - given - skipped),
    pct: expected ? Math.round((given / expected) * 100) : null,
  };
}

/**
 * Adesão de UM remédio em [from, to): doses dadas ÷ doses previstas.
 * É a regra única do app: telas de Saúde e relatório (report-utils) usam
 * esta função.
 * - Previstas = cada horário de `times` em cada dia em que o remédio valia
 *   (início, fim, encerrado).
 * - Horário que ainda não chegou (com folga de DOSE_GRACE_MIN depois de
 *   `now`) só conta se já foi marcado (ex.: dose dada um pouco antes).
 * - Dias antes de o remédio ser cadastrado no app só contam se tiverem
 *   marcação (ninguém tinha como marcar antes).
 * - Marcações de horários que não existem mais neste registro são ignoradas.
 */
export function medicationAdherence(
  med: MedicationForAdherence,
  doses: readonly DoseLike[],
  from: Date,
  to: Date,
  now: Date = new Date()
): Adherence {
  const times = sortTimes(med.times);
  if (times.length === 0 || to.getTime() <= from.getTime()) return finishAdherence(0, 0, 0);
  const marks = new Map<number, string>();
  for (const d of doses) if (d.medicationId === med.id) marks.set(d.scheduledAt.getTime(), d.status);
  const createdKey = toLocalDateInput(med.createdAt);
  const cutoff = now.getTime() - DOSE_GRACE_MIN * 60_000;
  let expected = 0;
  let given = 0;
  let skipped = 0;
  for (const day of dayKeysBetween(toLocalDateInput(from), toLocalDateInput(new Date(to.getTime() - 1)))) {
    if (!isScheduledOn(med, day)) continue;
    for (const time of times) {
      const at = parseLocalDateTime(day, time).getTime();
      if (at < from.getTime() || at >= to.getTime()) continue;
      const status = marks.get(at);
      const marked = status === "DADA" || status === "PULADA";
      if (!marked && (at > cutoff || day < createdKey)) continue;
      expected++;
      if (status === "DADA") given++;
      else if (status === "PULADA") skipped++;
    }
  }
  return finishAdherence(expected, given, skipped);
}

/** Soma a adesão de vários remédios. */
export function combineAdherence(list: readonly Adherence[]): Adherence {
  let expected = 0;
  let given = 0;
  let skipped = 0;
  for (const a of list) {
    expected += a.expected;
    given += a.given;
    skipped += a.skipped;
  }
  return finishAdherence(expected, given, skipped);
}

/** Adesão de vários remédios juntos em [from, to) (mesma regra de medicationAdherence). */
export function adherence(
  meds: readonly MedicationForAdherence[],
  doses: readonly DoseLike[],
  from: Date,
  to: Date,
  now: Date = new Date()
): Adherence {
  return combineAdherence(meds.map((m) => medicationAdherence(m, doses, from, to, now)));
}

/** "3 de 4 doses dadas" / "1 de 1 dose dada" / "Nenhuma dose prevista". */
export function adherenceText(a: Adherence): string {
  if (a.expected === 0) return "Nenhuma dose prevista";
  return `${a.given} de ${a.expected} ${a.expected === 1 ? "dose dada" : "doses dadas"}`;
}

/** "1 não dada" / "2 não dadas" (vazio quando não há). */
export function skippedText(n: number): string {
  if (n <= 0) return "";
  return `${n} ${n === 1 ? "não dada" : "não dadas"}`;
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
 * só aparecem se já foram marcados. Com `createdAt`, dias antes do cadastro
 * no app também só mostram o que foi marcado (como na adesão: ninguém tinha
 * como marcar antes). Dias sem nenhum horário são omitidos.
 */
export function doseHistory(
  med: MedicationLike & { createdAt?: Date },
  doses: readonly DoseLike[],
  fromKey: string,
  toKey: string,
  now: Date
): HistoryDay[] {
  const byKey = doseMap(doses);
  const createdKey = med.createdAt ? toLocalDateInput(med.createdAt) : null;
  const out: HistoryDay[] = [];
  for (const day of dayKeysBetween(fromKey, toKey).reverse()) {
    const beforeCreated = createdKey !== null && day < createdKey;
    const slots = slotsForDay([med], day)
      .map((s) => {
        const st = byKey.get(s.key);
        const status: DoseStatus | null = st === "DADA" || st === "PULADA" ? st : null;
        return { time: s.time, scheduledAt: s.scheduledAt, status };
      })
      .filter((s) => s.status !== null || (!beforeCreated && s.scheduledAt.getTime() <= now.getTime()));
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
 * Fim ao editar um remédio JÁ encerrado: o campo "Termina em" vazio mantém
 * o fim gravado (não estende o tratamento até hoje) e o fim nunca fica
 * depois de hoje. Encerrado sem fim nenhum continua sem fim.
 */
export function endDateOnEditStopped(
  formEnd: Date | null,
  currentEnd: Date | null,
  todayKeyStr: string
): Date | null {
  const end = formEnd ?? currentEnd;
  return end ? endDateOnStop(end, todayKeyStr) : null;
}

/** Dia local seguinte ("2026-10-07" → "2026-10-08"). */
export function nextDayKey(dayKey: string): string {
  return toLocalDateInput(addDays(parseLocalDate(dayKey), 1));
}

/** Dia local anterior ("2026-10-07" → "2026-10-06"). */
export function previousDayKey(dayKey: string): string {
  return toLocalDateInput(addDays(parseLocalDate(dayKey), -1));
}

/** Os dois conjuntos de horários são iguais (ignorando ordem, repetição e formato)? */
export function sameTimes(a: readonly string[], b: readonly string[]): boolean {
  const x = sortTimes(a);
  const y = sortTimes(b);
  return x.length === y.length && x.every((t, i) => t === y[i]);
}

/**
 * Troca de horários de um remédio EM USO: a partir de que dia os horários
 * novos valem num registro novo (o atual fica encerrado na véspera, com os
 * horários antigos, e o histórico/adesão/relatório dos dias passados não
 * muda). Devolve null quando basta editar o mesmo registro:
 * - os horários não mudaram;
 * - o remédio não está em uso (corrigir um encerrado é só correção);
 * - não há nenhuma marcação antes do dia da troca (nada a preservar);
 * - o fim informado é antes do dia da troca.
 * O dia da troca é hoje. Se hoje já tem dose marcada num horário que deixa
 * de existir, os horários novos valem a partir de amanhã (a marcação de
 * hoje continua aparecendo e ninguém é chamado a dar a dose de novo).
 */
export function scheduleChangeDay(opts: {
  med: Pick<MedicationLike, "times" | "active" | "endDate">;
  newTimes: readonly string[];
  newEndDate: Date | null;
  todayKey: string;
  /** Há alguma dose marcada antes de hoje neste registro? */
  markedBeforeToday: boolean;
  /** Horários ("HH:MM") de hoje que já têm marcação neste registro. */
  markedTimesToday: readonly string[];
}): string | null {
  const { med, newTimes, newEndDate, todayKey: today } = opts;
  if (sameTimes(med.times, newTimes)) return null;
  if (!isOngoing(med, today)) return null;
  const next = new Set(sortTimes(newTimes));
  const keepToday = opts.markedTimesToday.some((t) => {
    const n = normalizeTime(t);
    return n !== null && !next.has(n);
  });
  const day = keepToday ? nextDayKey(today) : today;
  // keepToday já quer dizer que hoje tem marcação a preservar
  if (!opts.markedBeforeToday && !keepToday) return null;
  if (newEndDate && toLocalDateInput(newEndDate) < day) return null;
  return day;
}

export type ResumePlan =
  /** Reativa o mesmo registro: active = true, sem fim, com este início. */
  | { mode: "same"; startDate: Date | null }
  /** O registro encerrado fica como está e um registro novo começa neste dia. */
  | { mode: "new"; startDate: Date };

/**
 * Reativar sem apagar o passado. O início real (`startDate`) nunca é
 * sobrescrito num registro que já valeu:
 * - parou hoje ou ainda nem terminou → reativa o mesmo registro;
 * - parou antes de hoje (ou encerrado sem fim) → o registro antigo fica
 *   encerrado como está e um registro novo começa hoje (ou no início
 *   original, se ele ainda vai chegar). Os dias parados não viram dose
 *   esquecida e o histórico antigo continua no relatório.
 * - parou antes mesmo de começar (nunca valeu) → reaproveita o registro,
 *   começando hoje ou no início original, se ele ainda vai chegar.
 */
export function resumePlan(
  med: { active: boolean; startDate: Date | null; endDate: Date | null },
  todayKeyStr: string
): ResumePlan {
  const endKey = med.endDate ? toLocalDateInput(med.endDate) : null;
  const startKey = med.startDate ? toLocalDateInput(med.startDate) : null;
  if (endKey !== null && endKey >= todayKeyStr) return { mode: "same", startDate: med.startDate };
  if (med.active && endKey === null) return { mode: "same", startDate: med.startDate };
  const start = startKey !== null && startKey > todayKeyStr ? parseLocalDate(startKey) : parseLocalDate(todayKeyStr);
  if (endKey !== null && startKey !== null && startKey > endKey) return { mode: "same", startDate: start };
  return { mode: "new", startDate: start };
}
