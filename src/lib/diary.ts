/*
 * Diário: funções puras (sem banco, sem criptografia) usadas pelas telas
 * /diario, /diario/[id], /diario/alimentos, /diario/conquistas e /padroes.
 * Testadas em diary.test.ts.
 */

import {
  FOOD_STATUS,
  HEALTH_TAGS,
  INTENSITY,
  LOCATIONS,
  LOG_TYPES,
  MILESTONE_AREAS,
  MOODS,
  SLEEP_QUALITY,
  TRIGGERS,
  labelOf,
  optionOf,
  type Option,
} from "./constants";
import { DAY_MS, addDays, formatDuration, parseLocalDate, parseLocalDateTime, toLocalDateInput } from "./dates";

// ───────── Tipos de registro ─────────

export const LOG_TYPE_VALUES = ["HUMOR", "CRISE", "SONO", "ALIMENTACAO", "CONQUISTA", "SAUDE", "NOTA"] as const;
export type LogType = (typeof LOG_TYPE_VALUES)[number];

export function isLogType(v: unknown): v is LogType {
  return typeof v === "string" && (LOG_TYPE_VALUES as readonly string[]).includes(v);
}

export function logTypeOption(type: string): Option {
  return optionOf(LOG_TYPES, type) ?? { value: type, label: "Registro", emoji: "📝", color: "#75736b" };
}

/** Atalhos grandes do diário (Humor tem botões próprios de 1 toque). */
export const QUICK_TYPES: LogType[] = ["CRISE", "SONO", "ALIMENTACAO", "CONQUISTA", "SAUDE", "NOTA"];

/** Título da tela de registro: "Registrar crise", "Registrar sono"… */
export function newLogTitle(type: LogType): string {
  const titles: Record<LogType, string> = {
    HUMOR: "Registrar humor",
    CRISE: "Registrar crise",
    SONO: "Registrar sono",
    ALIMENTACAO: "Registrar alimentação",
    CONQUISTA: "Registrar conquista",
    SAUDE: "Registrar saúde",
    NOTA: "Nova anotação",
  };
  return titles[type];
}

/** Resumo para a auditoria — nunca inclui conteúdo do registro. */
export function auditSummary(type: string): string {
  const label = logTypeOption(type).label.toLowerCase();
  return `Registro de ${label}`;
}

/** Mensagem acolhedora depois de salvar. */
export function savedMessage(type: string): string {
  switch (type) {
    case "CRISE":
      return "Crise registrada. Respire: você fez a sua parte, e isso ajuda a equipe a entender os gatilhos. 💙";
    case "CONQUISTA":
      return "Que alegria! Conquista registrada. 🎉";
    case "HUMOR":
      return "Humor registrado. 💙";
    case "SONO":
      return "Noite registrada.";
    case "ALIMENTACAO":
      return "Refeição registrada.";
    case "SAUDE":
      return "Registro de saúde salvo.";
    default:
      return "Registro salvo.";
  }
}

// ───────── Texto ─────────

/** Junta espaços/quebras de linha e corta com reticências. */
export function truncate(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return t.slice(0, Math.max(1, max - 1)).trimEnd() + "…";
}

/** "terça-feira, 6 de outubro" → "Terça-feira, 6 de outubro". */
export function capitalize(s: string): string {
  return s ? s.charAt(0).toLocaleUpperCase("pt-BR") + s.slice(1) : s;
}

/** Primeiro nome ("Ana Paula Souza" → "Ana"). */
export function firstName(name: string | null | undefined): string {
  return (name ?? "").trim().split(/\s+/)[0] ?? "";
}

/** Como chamar a criança nas frases: apelido ou primeiro nome. */
export function childCallName(child: { name: string; nickname?: string | null }): string {
  return child.nickname?.trim() || firstName(child.name) || "a criança";
}

/** 3.75 → "3,8" (vírgula decimal, 1 casa). */
export function formatDecimal(x: number, digits = 1): string {
  return x.toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

/** 9.3 horas → "9h18". */
export function formatHours(hours: number): string {
  return formatDuration(Math.round(hours * 60));
}

/** "2026-10-06" → "06/10". */
export function shortDayLabel(key: string): string {
  return `${key.slice(8, 10)}/${key.slice(5, 7)}`;
}

const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** Chave do mês local: "2026-10". */
export function monthKey(d: Date): string {
  return toLocalDateInput(d).slice(0, 7);
}

/** "2026-10" → "outubro de 2026". */
export function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  const name = MONTHS[(m ?? 1) - 1] ?? "";
  return `${name} de ${y}`;
}

/** Plural simples: plural(2, "vez", "vezes") → "2 vezes". */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** "Barulho, Fome +2": rótulos das opções, no máximo `max`. */
export function labelList(values: readonly string[] | null | undefined, options: readonly Option[], max = 3): string {
  const list = (values ?? []).map((v) => labelOf(options, v, v));
  if (list.length <= max) return list.join(", ");
  return `${list.slice(0, max).join(", ")} +${list.length - max}`;
}

// ───────── Alimentos ─────────

/** Nome de alimento padronizado: espaços limpos, 1ª letra maiúscula, até 40 caracteres. */
export function normalizeFoodName(name: string): string {
  const t = name.replace(/\s+/g, " ").trim().slice(0, 40).trim().toLocaleLowerCase("pt-BR");
  if (!t) return "";
  return t.charAt(0).toLocaleUpperCase("pt-BR") + t.slice(1);
}

/**
 * "arroz, feijão; banana\n ovo" → ["Arroz", "Feijão", "Banana", "Ovo"].
 * Aceita vírgula, ponto e vírgula, barra e quebra de linha; remove repetidos
 * (sem diferenciar maiúsculas) e limita a quantidade.
 */
export function parseFoods(input: string | null | undefined, max = 20): string[] {
  if (!input) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of input.split(/[,;\n/]+/)) {
    const name = normalizeFoodName(part);
    if (!name) continue;
    const k = name.toLocaleLowerCase("pt-BR");
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(name);
    if (out.length >= max) break;
  }
  return out;
}

/** Junta listas de alimentos sem repetir (ignora maiúsculas). */
export function mergeFoods(a: string[], b: string[], max = 30): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const f of [...a, ...b]) {
    const k = f.toLocaleLowerCase("pt-BR");
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(f);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Status de um alimento depois de a criança experimentá-lo de novo:
 * novo ou recusado passa a "Experimentando"; aceito continua aceito.
 */
export function nextFoodStatusOnTry(current: string | null | undefined): "ACEITA" | "EM_TESTE" {
  return current === "ACEITA" ? "ACEITA" : "EM_TESTE";
}

// ───────── Datas do formulário ─────────

/** Fim (exclusivo) do dia local de hoje: 00:00 de amanhã em Brasília. */
export function endOfLocalToday(now: Date = new Date()): Date {
  return addDays(parseLocalDate(toLocalDateInput(now)), 1);
}

const MAX_PAST_MS = 15 * 365 * DAY_MS;

/** Valida a data/hora de um registro: não pode ser depois de hoje nem absurda no passado. */
export function validateOccurredAt(d: Date, now: Date = new Date()): string | null {
  if (Number.isNaN(d.getTime())) return "Confira a data e a hora.";
  if (d.getTime() >= endOfLocalToday(now).getTime()) return "A data não pode ser depois de hoje.";
  if (d.getTime() < now.getTime() - MAX_PAST_MS) return "Confira a data: ela está muito no passado.";
  return null;
}

/** Minutos dormidos (pode ser negativo se as datas estiverem trocadas). */
export function sleepMinutes(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / 60_000);
}

export const MAX_SLEEP_HOURS = 20;

/** Valida "dormiu" e "acordou": acordou depois, no máximo 20h de sono, nada no futuro. */
export function validateSleepRange(start: Date, end: Date, now: Date = new Date()): string | null {
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return "Confira os dias e horários.";
  const min = sleepMinutes(start, end);
  if (min <= 0) return "A hora em que acordou precisa ser depois da hora em que dormiu.";
  if (min > MAX_SLEEP_HOURS * 60) return `O sono passou de ${MAX_SLEEP_HOURS} horas. Confira os dias e horários.`;
  if (end.getTime() >= endOfLocalToday(now).getTime()) return "A hora em que acordou não pode ser depois de hoje.";
  return validateOccurredAt(start, now);
}

/** Converte data + hora digitadas, recusando datas inexistentes (ex.: 31/02). */
export function safeLocalDateTime(date: string, time: string): Date | null {
  try {
    const d = parseLocalDateTime(date, time);
    if (toLocalDateInput(d) !== date) return null;
    return d;
  } catch {
    return null;
  }
}

/** Padrões do formulário de sono: dormiu ontem 21:00, acordou hoje 07:00. */
export function defaultSleepTimes(now: Date = new Date()) {
  const today = toLocalDateInput(now);
  const yesterday = toLocalDateInput(addDays(parseLocalDate(today), -1));
  return { startDate: yesterday, startTime: "21:00", endDate: today, endTime: "07:00" };
}

// ───────── Parâmetros de URL ─────────

/** Primeiro valor de um searchParam (pode vir repetido como lista). */
export function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export function parseTipoParam(v: string | string[] | undefined): LogType | null {
  const s = one(v);
  return isLogType(s) ? s : null;
}

/** "?antes=2026-09-20" → chave válida ou null. */
export function parseAntesParam(v: string | string[] | undefined): string | null {
  const s = one(v);
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = safeLocalDateTime(s, "00:00");
  return d ? s : null;
}

export const PATTERN_PERIODS = [7, 30, 90] as const;
export type PatternPeriod = (typeof PATTERN_PERIODS)[number];

export function parseDiasParam(v: string | string[] | undefined): PatternPeriod {
  const n = Number(one(v));
  return (PATTERN_PERIODS as readonly number[]).includes(n) ? (n as PatternPeriod) : 30;
}

/** Quantos dias de calendário cada página da linha do tempo mostra. */
export const TIMELINE_DAYS = 14;

/** Início da janela da linha do tempo: 13 dias antes do dia do registro mais recente. */
export function timelineWindowStart(latest: Date, days = TIMELINE_DAYS): Date {
  return addDays(parseLocalDate(toLocalDateInput(latest)), -(days - 1));
}

// ───────── Resumo legível ─────────

export type SummaryLog = {
  type: string;
  mood?: number | null;
  intensity?: number | null;
  durationMin?: number | null;
  triggers?: string[];
  helped?: string[];
  location?: string | null;
  sleepStart?: Date | null;
  sleepEnd?: Date | null;
  wakings?: number | null;
  sleepQuality?: number | null;
  foodStatus?: string | null;
  foods?: string[];
  healthTags?: string[];
  /** Anotação JÁ decifrada (ou null). */
  note?: string | null;
};

export function moodOption(mood: number | null | undefined): Option | undefined {
  return mood ? optionOf(MOODS, String(mood)) : undefined;
}

export function wakingsText(w: number): string {
  return w === 0 ? "não acordou à noite" : `acordou ${plural(w, "vez", "vezes")}`;
}

/**
 * Uma linha que resume o registro, para a linha do tempo.
 * Ex.: "Crise forte · 20 min · Barulho, Esperar / fila · Escola".
 */
export function summarizeLog(log: SummaryLog): string {
  const parts: string[] = [];
  const note = log.note ? truncate(log.note, 90) : "";
  switch (log.type) {
    case "CRISE": {
      const intensity = optionOf(INTENSITY, log.intensity ? String(log.intensity) : null);
      parts.push(intensity ? `Crise ${intensity.label.toLowerCase()}` : "Crise");
      if (log.durationMin) parts.push(formatDuration(log.durationMin));
      if (log.triggers?.length) parts.push(labelList(log.triggers, TRIGGERS));
      if (log.location) parts.push(labelOf(LOCATIONS, log.location, log.location));
      break;
    }
    case "HUMOR": {
      const m = moodOption(log.mood);
      parts.push(m ? `Humor: ${m.label}` : "Humor");
      break;
    }
    case "SONO": {
      const min = log.sleepStart && log.sleepEnd ? sleepMinutes(log.sleepStart, log.sleepEnd) : null;
      parts.push(min && min > 0 && min <= MAX_SLEEP_HOURS * 60 ? `Sono de ${formatDuration(min)}` : "Sono");
      if (log.wakings !== null && log.wakings !== undefined) parts.push(wakingsText(log.wakings));
      const q = optionOf(SLEEP_QUALITY, log.sleepQuality ? String(log.sleepQuality) : null);
      if (q) parts.push(`noite ${q.label.toLowerCase()}`);
      break;
    }
    case "ALIMENTACAO": {
      parts.push(labelOf(FOOD_STATUS, log.foodStatus, "Alimentação"));
      if (log.foods?.length) {
        const shown = log.foods.slice(0, 4).map((f) => f.toLocaleLowerCase("pt-BR"));
        parts.push(shown.join(", ") + (log.foods.length > 4 ? ` +${log.foods.length - 4}` : ""));
      }
      break;
    }
    case "CONQUISTA":
      parts.push(note || "Conquista");
      break;
    case "SAUDE":
      if (log.healthTags?.length) parts.push(`Saúde: ${labelList(log.healthTags, HEALTH_TAGS, 4)}`);
      else parts.push(note ? `Saúde: ${truncate(note, 70)}` : "Saúde");
      break;
    case "NOTA":
      parts.push(note || "Anotação");
      break;
    default:
      parts.push(logTypeOption(log.type).label);
  }
  return parts.join(" · ");
}

// ───────── Linha do tempo ─────────

/** Agrupa registros (já ordenados do mais novo para o mais antigo) por dia local. */
export function groupByLocalDay<T extends { occurredAt: Date }>(logs: T[]): { day: string; date: Date; items: T[] }[] {
  const out: { day: string; date: Date; items: T[] }[] = [];
  for (const l of logs) {
    const day = toLocalDateInput(l.occurredAt);
    const last = out[out.length - 1];
    if (last && last.day === day) last.items.push(l);
    else out.push({ day, date: parseLocalDate(day), items: [l] });
  }
  return out;
}

/** Contagem por tipo ("🌩️ 2 · 🙂 3") para o cabeçalho de cada dia. */
export function countByType(items: { type: string }[]): { type: string; emoji: string; label: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const i of items) counts.set(i.type, (counts.get(i.type) ?? 0) + 1);
  return LOG_TYPES.filter((t) => counts.has(t.value)).map((t) => ({
    type: t.value,
    emoji: t.emoji,
    label: t.label,
    count: counts.get(t.value)!,
  }));
}

// ───────── Conquistas ─────────

/**
 * Marcos adicionados à mão ficam às 12:00:01 do dia escolhido. O marco
 * criado a partir de um registro de conquista guarda o id dele
 * (Milestone.logId) e usa o mesmo horário (achievedAt = occurredAt).
 */
export function manualMilestoneDate(date: string): Date {
  return new Date(parseLocalDateTime(date, "12:00").getTime() + 1000);
}

/**
 * Nome do marco quando a pessoa não escreveu um: só a área ("Conquista:
 * Comunicação"). Nunca derivamos do texto da conquista, que é cifrado no
 * banco (o título do marco não é).
 */
export function defaultMilestoneTitle(area: string): string {
  const opt = optionOf(MILESTONE_AREAS, area);
  return opt && opt.value !== "OUTRO" ? `Conquista: ${opt.label}` : "Conquista";
}

export type ConquestItem =
  | { kind: "milestone"; id: string; at: Date; title: string; area: string; note: string | null; logId: string | null }
  | { kind: "log"; id: string; at: Date; note: string | null; authorId: string | null };

/**
 * Junta marcos e registros de conquista numa linha do tempo, sem repetir:
 * o registro que virou marco (Milestone.logId) aparece uma vez só (como
 * marco, com link para o registro).
 */
export function mergeConquests(
  milestones: { id: string; achievedAt: Date; title: string; area: string; note: string | null; logId: string | null }[],
  logs: { id: string; occurredAt: Date; note: string | null; authorId: string | null }[]
): ConquestItem[] {
  const linked = new Set<string>();
  const items: ConquestItem[] = milestones.map((m) => {
    const logId = m.logId ?? null;
    if (logId) linked.add(logId);
    return { kind: "milestone", id: m.id, at: m.achievedAt, title: m.title, area: m.area, note: m.note, logId };
  });
  for (const l of logs) {
    if (linked.has(l.id)) continue;
    items.push({ kind: "log", id: l.id, at: l.occurredAt, note: l.note, authorId: l.authorId });
  }
  return items.sort((a, b) => b.at.getTime() - a.at.getTime());
}

/** Agrupa itens (já ordenados) por mês local. */
export function groupByMonth<T extends { at: Date }>(items: T[]): { month: string; label: string; items: T[] }[] {
  const out: { month: string; label: string; items: T[] }[] = [];
  for (const it of items) {
    const month = monthKey(it.at);
    const last = out[out.length - 1];
    if (last && last.month === month) last.items.push(it);
    else out.push({ month, label: monthLabel(month), items: [it] });
  }
  return out;
}
