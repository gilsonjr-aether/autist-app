/*
 * Relatórios: regras puras (sem banco, sem criptografia), usadas por
 * /relatorios, /relatorios/ver, /relatorios/compartilhar, /r/[token] e pelo
 * resumo com IA. Testadas em report.test.ts.
 *
 * O relatório só DESCREVE o que a família registrou. Nada aqui diagnostica,
 * avalia tratamento ou sugere remédio.
 */

import { EVENT_TYPES, HELPED, INTENSITY, LOCATIONS, TRIGGERS, labelOf, optionOf, type Option } from "./constants";
import { attendanceCounts } from "./agenda";
import {
  DAY_MS,
  addDays,
  formatDate,
  formatTime,
  localWeekday,
  parseLocalDate,
  parseLocalDateTime,
  toLocalDateInput,
  todayKey,
} from "./dates";
import type { Patterns, Ranked } from "./patterns";

// ───────────────────────── Tipos do relatório ─────────────────────────

export type ReportChild = {
  /** Nome completo (aparece no cabeçalho do relatório). */
  name: string;
  /** Apelido ou primeiro nome, para as frases. */
  callName: string;
  emoji: string;
  /** "6 anos e 2 meses" (null sem data de nascimento). */
  ageText: string | null;
  ageYears: number | null;
  diagnosisLabel: string;
  /** "03/2024" quando a data do diagnóstico foi informada. */
  diagnosisSince: string | null;
  supportLevelLabel: string | null;
  communicationLabel: string | null;
};

export type ReportCrisis = {
  id: string;
  at: Date;
  intensity: number | null;
  durationMin: number | null;
  location: string | null;
  triggers: string[];
  helped: string[];
  /** Textos já decifrados. */
  antecedent: string | null;
  behavior: string | null;
  consequence: string | null;
  note: string | null;
};

export type ReportSleepNight = {
  id: string;
  /** Dia local do despertar ("YYYY-MM-DD"). */
  day: string;
  start: Date | null;
  end: Date | null;
  hours: number | null;
  wakings: number | null;
  quality: number | null;
  note: string | null;
};

export type ReportFood = {
  /** Registros de alimentação com situação marcada. */
  logs: number;
  status: { BEM: number; POUCO: number; RECUSOU: number };
  /** Alimentos mais anotados nas refeições do período. */
  eaten: { name: string; count: number }[];
  /** Lista de seletividade (situação atual, não depende do período). */
  accepted: string[];
  trying: { name: string; tries: number }[];
  refused: string[];
};

export type ReportHealthEntry = { id: string; at: Date; tags: string[]; note: string | null };

export type ReportMedication = {
  id: string;
  name: string;
  dosage: string;
  times: string[];
  prescriber: string | null;
  /** Último dia em que valeu, quando já foi encerrada. */
  endedOn: Date | null;
  adherence: AdherenceResult;
};

export type ReportConquest = { key: string; at: Date; title: string | null; area: string | null; note: string | null };

export type ReportQuestion = { id: string; text: string; forKind: string | null; createdAt: Date };

export type ReportNote = { id: string; at: Date; type: string; text: string };

export type ReportAbsence = { key: string; at: Date; title: string; type: string; allDay: boolean };

export type ReportData = {
  generatedAt: Date;
  /** Período [from, to): `to` é 00:00 do dia seguinte ao último dia. */
  from: Date;
  to: Date;
  lastDay: Date;
  days: number;
  child: ReportChild;
  patterns: Patterns;
  /** Mais recentes primeiro, no máximo REPORT_MAX_CRISES. */
  crises: ReportCrisis[];
  crisesTotal: number;
  sleep: ReportSleepNight[];
  food: ReportFood;
  health: ReportHealthEntry[];
  medications: ReportMedication[];
  adherence: AdherenceResult;
  therapies: TherapySummary[];
  absences: ReportAbsence[];
  conquests: ReportConquest[];
  questions: ReportQuestion[];
  /** Mais recentes primeiro, no máximo REPORT_MAX_NOTES. */
  notes: ReportNote[];
  notesTotal: number;
};

export const REPORT_MAX_CRISES = 100;
export const REPORT_MAX_NOTES = 100;

/** O período não tem nada para mostrar? */
export function isReportEmpty(d: ReportData): boolean {
  return (
    d.patterns.totals.logs === 0 &&
    d.medications.length === 0 &&
    d.therapies.length === 0 &&
    d.conquests.length === 0 &&
    d.questions.length === 0
  );
}

// ───────────────────────── Período ─────────────────────────

export const REPORT_PRESETS = [
  { days: 7, label: "Últimos 7 dias", hint: "Para a terapia da semana" },
  { days: 15, label: "Últimos 15 dias", hint: "Duas semanas de registros" },
  { days: 30, label: "Últimos 30 dias", hint: "Bom para a consulta do mês" },
  { days: 90, label: "Últimos 3 meses", hint: "Para o neuro ou o retorno" },
] as const;

export const DEFAULT_REPORT_DAYS = 30;
export const MAX_REPORT_DAYS = 366;

/** "2026-02-30" → false. Aceita só datas reais entre 2000 e 2100. */
export function isValidDay(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split("-").map(Number);
  return y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/** "2026-10-06" + 3 → "2026-10-09" (dias locais). */
export function shiftDay(key: string, days: number): string {
  return toLocalDateInput(addDays(parseLocalDate(key), days));
}

/** Últimos N dias terminando hoje (hoje incluído). */
export function presetRange(days: number, now: Date = new Date()): { de: string; ate: string } {
  const ate = todayKey(now);
  return { de: shiftDay(ate, -(Math.max(1, days) - 1)), ate };
}

export type ReportRange = { de: string; ate: string; from: Date; to: Date; days: number };

/** De/até (dias locais, inclusive) → intervalo [from, to). */
export function rangeFromKeys(de: string, ate: string): ReportRange {
  const from = parseLocalDate(de);
  const to = addDays(parseLocalDate(ate), 1);
  return { de, ate, from, to, days: Math.round((to.getTime() - from.getTime()) / DAY_MS) };
}

/**
 * Período do relatório a partir de ?de=&ate=. Corrige o que dá para
 * corrigir (datas trocadas, futuro, mais de 1 ano) e devolve um aviso curto.
 * Sem datas, mostra os últimos 30 dias.
 */
export function resolveReportRange(
  rawDe: string | string[] | undefined,
  rawAte: string | string[] | undefined,
  now: Date = new Date()
): { range: ReportRange; notice: string | null } {
  const today = todayKey(now);
  const fallback = () => {
    const p = presetRange(DEFAULT_REPORT_DAYS, now);
    return rangeFromKeys(p.de, p.ate);
  };
  const de0 = first(rawDe);
  const ate0 = first(rawAte);
  if (!de0 && !ate0) return { range: fallback(), notice: null };
  if (!isValidDay(de0) || !isValidDay(ate0)) {
    return { range: fallback(), notice: "Não entendi as datas escolhidas. Mostrando os últimos 30 dias." };
  }
  let de = de0;
  let ate = ate0;
  const notes: string[] = [];
  if (de > ate) {
    [de, ate] = [ate, de];
    notes.push("As datas estavam invertidas e foram trocadas.");
  }
  if (de > today) {
    return { range: fallback(), notice: "O período escolhido ainda não começou. Mostrando os últimos 30 dias." };
  }
  if (ate > today) {
    ate = today;
    notes.push("O relatório vai só até hoje.");
  }
  const minDe = shiftDay(ate, -(MAX_REPORT_DAYS - 1));
  if (de < minDe) {
    de = minDe;
    notes.push("O período máximo é de 1 ano, então o início foi ajustado.");
  }
  return { range: rangeFromKeys(de, ate), notice: notes.length ? notes.join(" ") : null };
}

/** Link da tela do relatório para um período. */
export function reportHref(de: string, ate: string): string {
  return `/relatorios/ver?de=${de}&ate=${ate}`;
}

/** "07/09/2026 a 06/10/2026 (30 dias)". */
export function periodText(from: Date, lastDay: Date, days: number): string {
  if (days <= 1) return `${formatDate(from)} (1 dia)`;
  return `${formatDate(from)} a ${formatDate(lastDay)} (${days} dias)`;
}

/** Dias locais ("YYYY-MM-DD") de [from, to). Limite de segurança: 400 dias. */
export function dayKeysInRange(from: Date, to: Date, max = 400): string[] {
  const out: string[] = [];
  if (to.getTime() <= from.getTime()) return out;
  const lastKey = toLocalDateInput(new Date(to.getTime() - 1));
  let key = toLocalDateInput(from);
  for (let i = 0; i < max && key <= lastKey; i++) {
    out.push(key);
    key = shiftDay(key, 1);
  }
  return out;
}

// ───────────────────────── Adesão a medicações ─────────────────────────

export type AdherenceResult = {
  /** Doses previstas pelos horários cadastrados. */
  expected: number;
  /** Marcadas como dadas. */
  given: number;
  /** Marcadas como "não foi dada". */
  skipped: number;
  /** Previstas sem nenhuma marcação (não quer dizer que não foram dadas). */
  unmarked: number;
  /** Dadas ÷ previstas, em % (null sem doses previstas). */
  pct: number | null;
};

export type MedicationForAdherence = {
  id: string;
  times: readonly string[];
  active: boolean;
  startDate: Date | null;
  endDate: Date | null;
  createdAt: Date;
};

export type DoseForAdherence = { medicationId: string; scheduledAt: Date; status: string };

/** Minutos depois do horário em que uma dose sem marcação passa a contar. */
export const DOSE_GRACE_MIN = 30;

function finishAdherence(expected: number, given: number, skipped: number): AdherenceResult {
  return {
    expected,
    given,
    skipped,
    unmarked: Math.max(0, expected - given - skipped),
    pct: expected ? Math.round((given / expected) * 100) : null,
  };
}

/** "8:00", "08:00" → "08:00"; inválidos e repetidos saem; em ordem. */
export function cleanTimes(times: readonly string[]): string[] {
  const out = new Set<string>();
  for (const raw of times) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(raw.trim());
    if (!m) continue;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h > 23 || min > 59) continue;
    out.add(`${String(h).padStart(2, "0")}:${m[2]}`);
  }
  return [...out].sort();
}

/**
 * O remédio estava valendo neste dia local? Encerrado sem data de fim não
 * tem horário previsto; com data de fim, vale até ela.
 */
export function medicationInEffect(
  med: Pick<MedicationForAdherence, "active" | "startDate" | "endDate">,
  dayKey: string
): boolean {
  if (!med.active && !med.endDate) return false;
  if (med.startDate && dayKey < toLocalDateInput(med.startDate)) return false;
  if (med.endDate && dayKey > toLocalDateInput(med.endDate)) return false;
  return true;
}

/** Valeu em pelo menos um dia de [from, to)? */
export function medicationInEffectDuring(
  med: Pick<MedicationForAdherence, "active" | "startDate" | "endDate">,
  from: Date,
  to: Date
): boolean {
  return dayKeysInRange(from, to).some((day) => medicationInEffect(med, day));
}

/**
 * Adesão de um remédio em [from, to): doses dadas ÷ doses previstas.
 * Previstas = cada horário de `times` em cada dia em que o remédio valia.
 * - Horário que ainda não chegou (com folga de DOSE_GRACE_MIN) só conta se já foi marcado.
 * - Dias antes de o remédio ser cadastrado no app só contam se tiverem marcação
 *   (ninguém tinha como marcar antes).
 * - Marcações de horários que não existem mais (horário mudou) são ignoradas.
 */
export function medicationAdherence(
  med: MedicationForAdherence,
  doses: readonly DoseForAdherence[],
  from: Date,
  to: Date,
  now: Date = new Date()
): AdherenceResult {
  const times = cleanTimes(med.times);
  if (times.length === 0) return finishAdherence(0, 0, 0);
  const marks = new Map<number, string>();
  for (const d of doses) if (d.medicationId === med.id) marks.set(d.scheduledAt.getTime(), d.status);
  const createdKey = toLocalDateInput(med.createdAt);
  const cutoff = now.getTime() - DOSE_GRACE_MIN * 60_000;
  let expected = 0;
  let given = 0;
  let skipped = 0;
  for (const day of dayKeysInRange(from, to)) {
    if (!medicationInEffect(med, day)) continue;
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
export function combineAdherence(list: readonly AdherenceResult[]): AdherenceResult {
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

// ───────────────────────── Terapias e consultas ─────────────────────────

export type TherapySummary = {
  type: string;
  label: string;
  emoji: string;
  REALIZADA: number;
  FALTA: number;
  CANCELADA: number;
  REMARCADA: number;
  /** Datas que já passaram sem anotação de presença. */
  unmarked: number;
  /** Realizadas ÷ (realizadas + faltas), em %. Canceladas e remarcadas não contam. */
  presencePct: number | null;
};

/**
 * Presença por tipo de compromisso. Cada item é uma data: com `status`
 * (anotação de presença) ou `null` (já passou e ninguém anotou).
 * Ordem: a mesma de EVENT_TYPES.
 */
export function attendanceByType(items: readonly { type: string; status: string | null }[]): TherapySummary[] {
  const groups = new Map<string, { status: string | null }[]>();
  for (const it of items) {
    const arr = groups.get(it.type);
    if (arr) arr.push(it);
    else groups.set(it.type, [it]);
  }
  const order = (t: string) => {
    const i = EVENT_TYPES.findIndex((e) => e.value === t);
    return i === -1 ? EVENT_TYPES.length : i;
  };
  return [...groups.entries()]
    .sort((a, b) => order(a[0]) - order(b[0]) || a[0].localeCompare(b[0]))
    .map(([type, rows]) => {
      const counts = attendanceCounts(rows.filter((r): r is { status: string } => r.status !== null));
      const opt = optionOf(EVENT_TYPES, type);
      const done = counts.REALIZADA + counts.FALTA;
      return {
        type,
        label: opt?.label ?? "Outro",
        emoji: opt?.emoji ?? "📌",
        ...counts,
        unmarked: rows.filter((r) => r.status === null).length,
        presencePct: done ? Math.round((counts.REALIZADA / done) * 100) : null,
      };
    });
}

/** Presença somando todos os tipos. */
export function overallPresence(list: readonly TherapySummary[]): { done: number; missed: number; pct: number | null } {
  const done = list.reduce((s, t) => s + t.REALIZADA, 0);
  const missed = list.reduce((s, t) => s + t.FALTA, 0);
  return { done, missed, pct: done + missed ? Math.round((done / (done + missed)) * 100) : null };
}

// ───────────────────────── Links compartilhados ─────────────────────────

export const SHARE_PERIODS = [
  { value: "7", label: "Últimos 7 dias" },
  { value: "30", label: "Últimos 30 dias" },
  { value: "90", label: "Últimos 3 meses" },
] as const satisfies readonly Option[];

export const SHARE_VALIDITY = [
  { value: "7", label: "7 dias" },
  { value: "30", label: "30 dias" },
] as const satisfies readonly Option[];

/** Limite de links ativos por criança (evita links esquecidos espalhados). */
export const MAX_ACTIVE_SHARE_LINKS = 20;

export type ShareStatus = "ATIVO" | "EXPIRADO" | "CANCELADO";

export function shareLinkStatus(link: { expiresAt: Date; revokedAt: Date | null }, now: Date = new Date()): ShareStatus {
  if (link.revokedAt) return "CANCELADO";
  if (link.expiresAt.getTime() <= now.getTime()) return "EXPIRADO";
  return "ATIVO";
}

/** Formato do token gerado por randomToken() (base64url). Evita consultas com lixo. */
export function isWellFormedToken(t: unknown): t is string {
  return typeof t === "string" && /^[A-Za-z0-9_-]{24,128}$/.test(t);
}

/** Período coberto por um link: "últimos 30 dias". */
export function sharePeriodText(periodDays: number): string {
  return periodDays === 90 ? "últimos 3 meses" : `últimos ${periodDays} dias`;
}

/** Link do WhatsApp com a mensagem pronta (sem o nome da criança). */
export function whatsappShareUrl(url: string, expiresAt: Date): string {
  const msg =
    `Olá! Este é o link do relatório de acompanhamento que registramos no Caminho Azul. ` +
    `Ele vale até ${formatDate(expiresAt)}: ${url}`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

// ───────────────────────── Privacidade (resumo com IA) ─────────────────────────

/** Junta espaços e quebras de linha e corta com reticências. */
export function truncateText(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return t.slice(0, Math.max(1, max - 1)).trimEnd() + "…";
}

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Partículas de nome que não identificam ninguém sozinhas. */
const NAME_PARTICLES = new Set(["da", "de", "do", "das", "dos", "di", "du", "del", "della", "van", "von", "e", "y", "la", "le"]);

/** Títulos e palavras de instituição: "Dra. Ana", "Escola Sol". Não são nomes. */
const NOT_NAMES = new Set([
  "dr", "dra", "doutor", "doutora", "prof", "profa", "professor", "professora", "tia", "tio", "sr", "sra", "dona", "seu",
  "escola", "colegio", "colégio", "creche", "clinica", "clínica", "centro", "instituto", "hospital", "consultorio",
  "consultório", "espaco", "espaço", "ubs", "upa", "caps", "apae", "associacao", "associação", "fono", "neuro",
  "terapeuta", "psicologa", "psicóloga", "psicologo", "psicólogo", "pediatra", "equipe", "emergencia", "emergência",
  "samu", "plano", "unimed", "amil",
]);

function nameTokens(name: string): string[] {
  return name
    .split(/[\s.,;:()/-]+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

/** Sem acentos e em minúsculas: "Antônio" e "ANTONIO" viram "antonio". */
export function foldName(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
}

/** Letras que costumam aparecer com ou sem acento (ou cedilha/til). */
const ACCENT_VARIANTS: Record<string, string> = {
  a: "aàáâãäå",
  e: "eèéêë",
  i: "iìíîï",
  o: "oòóôõö",
  u: "uùúûü",
  c: "cç",
  n: "nñ",
  y: "yýÿ",
};

/**
 * Trecho de regex que casa a palavra com ou sem acento: "antonio" casa
 * "Antônio", "Antonio" e "Antônio" (acento digitado separado).
 */
function accentInsensitive(token: string): string {
  return [...foldName(token)]
    .map((ch) => (ACCENT_VARIANTS[ch] ? `[${ACCENT_VARIANTS[ch]}]` : escapeRegExp(ch)) + "\\p{M}*")
    .join("");
}

export type NameScrubber = (text: string) => string;

/** Nome e apelido de uma criança (a do relatório ou outra da família). */
export type ChildNames = { name: string; nickname?: string | null };

/** Nomes a apagar antes do envio à IA: pessoas (equipe, membros) e crianças da família. */
export type FamilyNames = { people: string[]; children: ChildNames[] };

/**
 * Cria uma função que tira nomes de textos livres antes de enviá-los à IA:
 * - nome completo, primeiro nome e apelido da criança → "a criança";
 * - outras partes do nome da criança (sobrenomes) → "[nome]";
 * - nomes e apelidos das outras crianças da família (irmãos) → "[nome]";
 * - nomes de outras pessoas (equipe, família) → "[nome]".
 * Não diferencia maiúsculas nem acentos ("Joao" = "João") e não quebra
 * palavras ("Ana" não mexe em "banana").
 */
export function makeNameScrubber(
  child: ChildNames,
  otherNames: readonly string[] = [],
  otherChildren: readonly ChildNames[] = []
): NameScrubber {
  const terms = new Map<string, { pattern: string; repl: string }>();
  const add = (raw: string, repl: string, minLen: number) => {
    const tokens = nameTokens(raw);
    if (tokens.length === 0) return;
    const joined = tokens.join(" ");
    if (joined.length < minLen) return;
    const key = foldName(joined);
    if (terms.has(key)) return; // o primeiro (criança do relatório) tem prioridade
    terms.set(key, { pattern: tokens.map(accentInsensitive).join("[\\s.-]+"), repl });
  };

  /** Nome completo, apelido, nome composto, primeiro nome e sobrenomes. */
  const addChild = (c: ChildNames, repl: string) => {
    const tokens = nameTokens(c.name);
    add(c.name, repl, 2);
    if (c.nickname) add(c.nickname, repl, 2);
    // Nome composto ("João Pedro", "Ana-Clara") e primeiro nome
    if (tokens.length > 2 && !NAME_PARTICLES.has(foldName(tokens[1]))) {
      add(tokens.slice(0, 2).join(" "), repl, 2);
    }
    if (tokens[0]) add(tokens[0], repl, 2);
    for (const t of tokens.slice(1)) {
      if (!NAME_PARTICLES.has(foldName(t))) add(t, "[nome]", 3);
    }
  };

  addChild(child, "a criança");
  for (const other of otherChildren) addChild(other, "[nome]");
  for (const other of otherNames) {
    const tokens = nameTokens(other);
    if (tokens.length === 0) continue;
    add(other, "[nome]", 3);
    // Primeiro nome "de verdade" (pula títulos: "Dra. Ana Souza" → "Ana")
    const firstReal = tokens.find((t) => {
      const low = t.toLocaleLowerCase("pt-BR");
      return !NOT_NAMES.has(low) && !NOT_NAMES.has(foldName(t)) && !NAME_PARTICLES.has(foldName(t));
    });
    if (firstReal) add(firstReal, "[nome]", 3);
  }
  if (terms.size === 0) return (text) => text;

  const list = [...terms.entries()].sort((a, b) => b[0].length - a[0].length);
  const byKey = new Map(list.map(([k, v]) => [k, v.repl]));
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.map(([, v]) => v.pattern).join("|")})(?![\\p{L}\\p{N}])`, "giu");

  return (text: string) =>
    text.replace(re, (match: string, offset: number, whole: string) => {
      const key = foldName(nameTokens(match).join(" "));
      const repl = byKey.get(key) ?? "[nome]";
      // "Pedro chorou." → "A criança chorou."
      const before = whole.slice(0, offset);
      const startsSentence = before.trim() === "" || /[.!?]\s*$/.test(before);
      return startsSentence && repl === "a criança" ? "A criança" : repl;
    });
}

// ───────────────────────── Texto enviado à IA ─────────────────────────

export const AI_MAX_CRISES = 30;
export const AI_ABC_MAX_CHARS = 300;
export const AI_DAILY_LIMIT = 10;
export const AI_WINDOW_MS = 24 * 60 * 60 * 1000;

export type AiPayloadInput = {
  ageYears: number | null;
  diagnosisLabel: string;
  supportLevelLabel: string | null;
  communicationLabel: string | null;
  from: Date;
  lastDay: Date;
  days: number;
  patterns: Patterns;
  crises: Pick<
    ReportCrisis,
    "at" | "intensity" | "durationMin" | "location" | "triggers" | "helped" | "antecedent" | "behavior" | "consequence"
  >[];
};

/** Só o que a IA precisa: nada de nome, contatos, remédios, escola ou anotações gerais. */
export function aiInputFromReport(d: ReportData): AiPayloadInput {
  return {
    ageYears: d.child.ageYears,
    diagnosisLabel: d.child.diagnosisLabel,
    supportLevelLabel: d.child.supportLevelLabel,
    communicationLabel: d.child.communicationLabel,
    from: d.from,
    lastDay: d.lastDay,
    days: d.days,
    patterns: d.patterns,
    crises: d.crises.map((c) => ({
      at: c.at,
      intensity: c.intensity,
      durationMin: c.durationMin,
      location: c.location,
      triggers: c.triggers,
      helped: c.helped,
      antecedent: c.antecedent,
      behavior: c.behavior,
      consequence: c.consequence,
    })),
  };
}

const WEEKDAY_NAMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** 3.75 → "3,8". */
export function decimal(x: number, digits = 1): string {
  return x.toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

function rankedLine(list: Ranked[], max = 5): string {
  return list
    .slice(0, max)
    .map((r) => `${r.label} (${r.count} ${r.count === 1 ? "vez" : "vezes"})`)
    .join("; ");
}

function labels(values: readonly string[], options: readonly Option[]): string {
  return values.map((v) => labelOf(options, v, v)).join(", ");
}

/**
 * Texto (sem nomes) com os números e as crises do período, enviado como
 * mensagem do usuário ao modelo. Textos livres passam por `scrub` e são
 * cortados em AI_ABC_MAX_CHARS.
 */
export function buildAiPayload(input: AiPayloadInput, scrub: NameScrubber): string {
  const p = input.patterns;
  const t = p.totals;
  const free = (s: string | null | undefined) => (s ? truncateText(scrub(s), AI_ABC_MAX_CHARS) : "");
  const lines: string[] = [];
  const push = (...xs: string[]) => lines.push(...xs);

  push(
    "Dados registrados pela família no aplicativo Caminho Azul. Nomes de pessoas foram removidos.",
    `Período: ${formatDate(input.from)} a ${formatDate(input.lastDay)} (${input.days} ${input.days === 1 ? "dia" : "dias"}).`,
    "",
    "## Sobre a criança",
    `- Idade: ${input.ageYears !== null ? `${input.ageYears} ${input.ageYears === 1 ? "ano" : "anos"}` : "não informada"}`,
    `- Situação: ${input.diagnosisLabel}`,
    `- Nível de suporte: ${input.supportLevelLabel ?? "não informado"}`,
    `- Comunicação: ${input.communicationLabel ?? "não informada"}`,
    "",
    "## Números do período",
    `- Registros no diário: ${t.logs}`
  );
  if (t.crises > 0) {
    const extra: string[] = [`fortes: ${t.crisesStrong}`];
    if (t.avgIntensity !== null) extra.push(`intensidade média ${decimal(t.avgIntensity)} (1 = leve, 3 = forte)`);
    if (t.avgCrisisMinutes !== null) extra.push(`duração média ${decimal(t.avgCrisisMinutes, 0)} min`);
    push(`- Crises: ${t.crises} (${extra.join("; ")})`);
    const bp = p.crisesByPeriod;
    push(`- Crises por período do dia: madrugada ${bp.MADRUGADA}, manhã ${bp.MANHA}, tarde ${bp.TARDE}, noite ${bp.NOITE}`);
    push(`- Crises na primeira metade do período: ${p.trend.firstHalf}; na segunda metade: ${p.trend.secondHalf}`);
  } else {
    push("- Crises: nenhuma registrada");
  }
  if (t.moodCount > 0 && t.moodAvg !== null) {
    push(`- Humor médio: ${decimal(t.moodAvg)} (1 = muito difícil, 5 = ótimo), em ${t.moodCount} registros`);
  }
  if (t.sleepNights > 0) {
    const parts = [`${t.sleepNights} noites registradas`];
    if (t.sleepAvgHours !== null) parts.push(`média de ${decimal(t.sleepAvgHours)} horas`);
    parts.push(`${t.sleepBadNights} noites ruins`);
    if (t.avgWakings !== null) parts.push(`${decimal(t.avgWakings)} despertares por noite em média`);
    push(`- Sono: ${parts.join("; ")}`);
    const { afterBad, afterGood } = p.sleepVsCrises;
    if (afterBad.nights + afterGood.nights > 0) {
      push(
        `- Dias com crise depois de noite ruim: ${afterBad.withCrisis} de ${afterBad.nights}; depois de noite boa: ${afterGood.withCrisis} de ${afterGood.nights}`
      );
    }
  }
  if (t.foodLogs > 0) push(`- Alimentação: ${t.foodLogs} registros; recusou a refeição em ${t.foodRefusals}`);
  push(`- Conquistas registradas: ${t.achievements}`);
  if (t.healthEvents > 0) {
    push(`- Registros de saúde: ${t.healthEvents}${p.healthTags.length ? ` (${rankedLine(p.healthTags)})` : ""}`);
  }

  if (p.insights.length) {
    push("", "## Frases calculadas pelo aplicativo", ...p.insights.map((i) => `- ${scrub(i)}`));
  }
  if (p.topTriggers.length) push("", "## O que apareceu antes das crises", `- ${rankedLine(p.topTriggers)}`);
  if (p.topHelped.length) push("", "## O que ajudou a acalmar", `- ${rankedLine(p.topHelped)}`);
  if (p.topLocations.length) push("", "## Onde as crises aconteceram", `- ${rankedLine(p.topLocations)}`);

  const crises = [...input.crises].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, AI_MAX_CRISES);
  if (crises.length) {
    push("", `## Crises (mais recentes primeiro, até ${AI_MAX_CRISES})`);
    crises.forEach((c, i) => {
      const head = [`${formatDate(c.at)} ${formatTime(c.at)} (${WEEKDAY_NAMES[localWeekday(c.at)]})`];
      const intensity = optionOf(INTENSITY, c.intensity ? String(c.intensity) : null);
      if (intensity) head.push(`intensidade ${intensity.label.toLowerCase()}`);
      if (c.durationMin) head.push(`${c.durationMin} min`);
      if (c.location) head.push(`local: ${labelOf(LOCATIONS, c.location, c.location)}`);
      push(`${i + 1}. ${head.join(" · ")}`);
      if (c.triggers.length) push(`   Antes (marcado): ${labels(c.triggers, TRIGGERS)}`);
      if (c.helped.length) push(`   O que ajudou: ${labels(c.helped, HELPED)}`);
      const a = free(c.antecedent);
      const b = free(c.behavior);
      const d = free(c.consequence);
      if (a) push(`   O que aconteceu antes: ${a}`);
      if (b) push(`   O que a criança fez: ${b}`);
      if (d) push(`   Como terminou: ${d}`);
    });
  }

  push("", "Escreva o resumo para a família seguindo as orientações.");
  return lines.join("\n");
}

// ───────────────────────── Resumo com IA: exibição ─────────────────────────

export type SummaryBlock =
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] };

/**
 * Converte o texto do modelo (markdown simples) em blocos para mostrar
 * sem HTML cru: títulos (#, ## ou **Título**), listas (-, *, •, 1.) e parágrafos.
 */
export function parseSummary(text: string): SummaryBlock[] {
  const blocks: SummaryBlock[] = [];
  // Parágrafo e lista nunca ficam abertos ao mesmo tempo.
  const acc: { para: string[]; list: { ordered: boolean; items: string[] } | null } = { para: [], list: null };
  const flush = () => {
    if (acc.para.length) blocks.push({ kind: "paragraph", text: acc.para.join(" ") });
    if (acc.list && acc.list.items.length) blocks.push({ kind: "list", ordered: acc.list.ordered, items: acc.list.items });
    acc.para = [];
    acc.list = null;
  };

  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line || /^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      flush();
      continue;
    }
    const heading = /^#{1,6}\s+(.+?)\s*#*$/.exec(line) ?? /^\*\*([^*]+?)\*\*:?$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ kind: "heading", text: heading[1].replace(/\*\*/g, "").trim() });
      continue;
    }
    const ul = /^[-*•]\s+(.+)$/.exec(line);
    const ol = /^\d{1,2}[.)]\s+(.+)$/.exec(line);
    const item = ul ?? ol;
    if (item) {
      const ordered = !ul;
      if (!acc.list || acc.list.ordered !== ordered) {
        flush();
        acc.list = { ordered, items: [] };
      }
      acc.list.items.push(item[1].trim());
      continue;
    }
    if (acc.list && acc.list.items.length && /^\s{2,}/.test(raw)) {
      // continuação do item anterior (linha recuada)
      acc.list.items[acc.list.items.length - 1] += ` ${line}`;
      continue;
    }
    if (acc.list) flush();
    acc.para.push(line);
  }
  flush();
  return blocks;
}

/** "Texto **forte** aqui" → partes com e sem negrito. */
export function inlineParts(text: string): { text: string; strong: boolean }[] {
  const out: { text: string; strong: boolean }[] = [];
  const re = /\*\*(.+?)\*\*/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), strong: false });
    out.push({ text: m[1], strong: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), strong: false });
  return out.length ? out : [{ text, strong: false }];
}

/** Versão em texto simples (para copiar e colar no WhatsApp ou e-mail). */
export function summaryPlainText(text: string): string {
  return parseSummary(text)
    .map((b) => {
      const clean = (s: string) => s.replace(/\*\*(.+?)\*\*/g, "$1");
      if (b.kind === "heading") return clean(b.text).toLocaleUpperCase("pt-BR");
      if (b.kind === "paragraph") return clean(b.text);
      return b.items.map((it, i) => `${b.ordered ? `${i + 1}.` : "•"} ${clean(it)}`).join("\n");
    })
    .join("\n\n");
}
