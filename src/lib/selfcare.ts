/*
 * Cuidar de mim: escalas do check-in, sinais de sobrecarga, histórico,
 * mensagens de acolhimento e pedidos de ajuda pelo WhatsApp.
 * Puro (sem banco e sem "server-only"): pode ser usado no cliente.
 * Testado em selfcare.test.ts.
 *
 * O app não diagnostica: needsSupport() só decide quando mostrar um cartão
 * gentil com caminhos de apoio, nunca rotula a pessoa.
 */

import { addDays, DAY_MS, parseLocalDate, toLocalDateInput, todayKey } from "./dates";
import type { Option } from "./constants";

// ───────────────────────── Escalas do check-in ─────────────────────────

export type ScaleKey = "energy" | "stress" | "sleep" | "support";

export type Scale = {
  key: ScaleKey;
  question: string;
  /** Nome curto para o resumo e o histórico. */
  short: string;
  optional?: boolean;
  options: readonly Option[];
};

export const ENERGY_SCALE: Scale = {
  key: "energy",
  question: "Como está sua energia hoje?",
  short: "Energia",
  options: [
    { value: "1", label: "Esgotada", emoji: "🪫" },
    { value: "2", label: "Cansada", emoji: "😮‍💨" },
    { value: "3", label: "Mais ou menos", emoji: "😐" },
    { value: "4", label: "Bem", emoji: "🙂" },
    { value: "5", label: "Com energia", emoji: "⚡" },
  ],
};

export const STRESS_SCALE: Scale = {
  key: "stress",
  question: "Quanto estresse você está sentindo?",
  short: "Estresse",
  options: [
    { value: "1", label: "Tranquila", emoji: "😌" },
    { value: "2", label: "Pouco", emoji: "🙂" },
    { value: "3", label: "Médio", emoji: "😐" },
    { value: "4", label: "Muito", emoji: "😣" },
    { value: "5", label: "No limite", emoji: "😫" },
  ],
};

export const SLEEP_SCALE: Scale = {
  key: "sleep",
  question: "Como você dormiu?",
  short: "Sono",
  options: [
    { value: "1", label: "Muito mal", emoji: "😩" },
    { value: "2", label: "Mal", emoji: "😕" },
    { value: "3", label: "Mais ou menos", emoji: "😐" },
    { value: "4", label: "Bem", emoji: "🙂" },
    { value: "5", label: "Muito bem", emoji: "😴" },
  ],
};

export const SUPPORT_SCALE: Scale = {
  key: "support",
  question: "Você se sentiu apoiada?",
  short: "Apoio",
  optional: true,
  options: [
    { value: "1", label: "Nada", emoji: "😔" },
    { value: "2", label: "Pouco", emoji: "😕" },
    { value: "3", label: "Mais ou menos", emoji: "😐" },
    { value: "4", label: "Bastante", emoji: "🙂" },
    { value: "5", label: "Muito", emoji: "🤗" },
  ],
};

export const SCALES: readonly Scale[] = [ENERGY_SCALE, STRESS_SCALE, SLEEP_SCALE, SUPPORT_SCALE];

/** Opção da escala para um valor 1..5 (ou undefined). */
export function scaleOption(scale: Scale, value: number | null | undefined): Option | undefined {
  if (value === null || value === undefined) return undefined;
  return scale.options.find((o) => o.value === String(value));
}

/** Valor válido da escala (inteiro de 1 a 5). */
export function isScaleValue(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5;
}

// ───────────────────────── Check-ins por dia ─────────────────────────

export type CheckinLike = {
  createdAt: Date;
  energy: number;
  stress: number;
  sleep: number;
  support?: number | null;
};

/** Último check-in de cada dia (fuso de Brasília), por chave "YYYY-MM-DD". */
export function latestPerDay<T extends CheckinLike>(checkins: readonly T[]): Map<string, T> {
  const out = new Map<string, T>();
  for (const c of checkins) {
    const k = toLocalDateInput(c.createdAt);
    const cur = out.get(k);
    if (!cur || c.createdAt.getTime() > cur.createdAt.getTime()) out.set(k, c);
  }
  return out;
}

/** Chaves dos últimos `n` dias, do mais antigo até hoje. */
export function lastDayKeys(n: number, now: Date = new Date()): string[] {
  const today = parseLocalDate(todayKey(now));
  const keys: string[] = [];
  for (let i = n - 1; i >= 0; i--) keys.push(toLocalDateInput(addDays(today, -i)));
  return keys;
}

/** Check-in de hoje (o mais recente), se houver. */
export function todayCheckin<T extends CheckinLike>(checkins: readonly T[], now: Date = new Date()): T | null {
  return latestPerDay(checkins).get(todayKey(now)) ?? null;
}

export type SupportSignals = {
  /** Dias (dos últimos 7) com estresse 4 ou 5. */
  highStressDays: number;
  /** Dias (dos últimos 7) com energia 1 ou 2. */
  lowEnergyDays: number;
  needsSupport: boolean;
};

export const SUPPORT_WINDOW_DAYS = 7;
export const HIGH_STRESS = 4;
export const LOW_ENERGY = 2;
export const HIGH_STRESS_DAYS = 3;
export const LOW_ENERGY_DAYS = 4;

/**
 * Conta os dias pesados da última semana (hoje e os 6 dias antes), usando o
 * último check-in de cada dia: vários check-ins no mesmo dia contam uma vez.
 */
export function supportSignals(checkins: readonly CheckinLike[], now: Date = new Date()): SupportSignals {
  const byDay = latestPerDay(checkins);
  let highStressDays = 0;
  let lowEnergyDays = 0;
  for (const k of lastDayKeys(SUPPORT_WINDOW_DAYS, now)) {
    const c = byDay.get(k);
    if (!c) continue;
    if (c.stress >= HIGH_STRESS) highStressDays++;
    if (c.energy <= LOW_ENERGY) lowEnergyDays++;
  }
  return {
    highStressDays,
    lowEnergyDays,
    needsSupport: highStressDays >= HIGH_STRESS_DAYS || lowEnergyDays >= LOW_ENERGY_DAYS,
  };
}

/**
 * true quando a semana foi pesada: estresse alto (4+) em 3 ou mais dos
 * últimos 7 dias, ou energia baixa (2 ou menos) em 4 ou mais deles.
 */
export function needsSupport(checkins: readonly CheckinLike[], now: Date = new Date()): boolean {
  return supportSignals(checkins, now).needsSupport;
}

/** Quantos dias o histórico da tela mostra. */
export const HISTORY_DAYS = 14;

/** Início (00:00 de Brasília) do primeiro dia do histórico: o que precisa vir do banco. */
export function historyStart(days = HISTORY_DAYS, now: Date = new Date()): Date {
  return addDays(parseLocalDate(todayKey(now)), -(days - 1));
}

export type HistoryDay<T extends CheckinLike> = { key: string; date: Date; checkin: T | null };

/** Os últimos `days` dias (mais antigo primeiro) com o check-in de cada um ou null. */
export function historyDays<T extends CheckinLike>(
  checkins: readonly T[],
  days = 14,
  now: Date = new Date()
): HistoryDay<T>[] {
  const byDay = latestPerDay(checkins);
  return lastDayKeys(days, now).map((key) => ({ key, date: parseLocalDate(key), checkin: byDay.get(key) ?? null }));
}

// ───────────────────────── Mensagens de acolhimento ─────────────────────────

export const DAILY_MESSAGES = [
  "Você está fazendo o melhor que pode. E isso é muito.",
  "Descansar também é cuidar.",
  "Pedir ajuda é sinal de força, não de fraqueza.",
  "Um passo de cada vez. O dia de hoje já conta.",
  "Você não precisa ser perfeita para cuidar bem.",
  "Seus sentimentos importam tanto quanto as tarefas do dia.",
  "Tudo bem ter um dia difícil. Amanhã é outro dia.",
  "Beba um copo d’água e respire fundo. Você merece essa pausa.",
  "Cuidar de você também é cuidar de quem você ama.",
  "Comemore as pequenas vitórias, inclusive as suas.",
  "Você não está sozinha nessa caminhada.",
  "Comer, dormir e respirar não são luxo. São o básico que você merece.",
  "Está tudo bem dizer não ao que pesa demais hoje.",
  "Cada dia que você atravessa já é uma conquista.",
] as const;

/** Número do dia (desde 1970) no fuso de Brasília. */
function localDayNumber(now: Date): number {
  const [y, m, d] = todayKey(now).split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / DAY_MS);
}

/** Mensagem do dia: muda à meia-noite de Brasília e é a mesma o dia todo. */
export function dailyMessage(now: Date = new Date()): string {
  const n = localDayNumber(now);
  return DAILY_MESSAGES[((n % DAILY_MESSAGES.length) + DAILY_MESSAGES.length) % DAILY_MESSAGES.length];
}

// ───────────────────────── Pedir ajuda ─────────────────────────

export type HelpRequestKey = "FICAR_1H" | "BUSCAR_ESCOLA" | "CONVERSAR" | "REFEICAO";

export const HELP_REQUESTS = [
  { value: "FICAR_1H", label: "Ficar com a criança 1 hora", emoji: "🧸" },
  { value: "BUSCAR_ESCOLA", label: "Buscar na escola", emoji: "🏫" },
  { value: "CONVERSAR", label: "Conversar um pouco", emoji: "💬" },
  { value: "REFEICAO", label: "Ajudar com uma refeição", emoji: "🍲" },
] as const satisfies readonly (Option & { value: HelpRequestKey })[];

export function isHelpRequestKey(v: string): v is HelpRequestKey {
  return HELP_REQUESTS.some((r) => r.value === v);
}

/** Como chamar a pessoa na mensagem: nome curto ("Vó Maria", "Paula"). */
export function greetingName(name: string | null | undefined): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  return words.length <= 2 ? words.join(" ") : words[0];
}

/**
 * Mensagem pronta para o WhatsApp. Sem dados de saúde: só o pedido,
 * o nome de quem recebe e o nome curto da criança.
 */
export function helpMessage(
  request: HelpRequestKey,
  opts: { contactName?: string | null; childName?: string | null } = {}
): string {
  const who = greetingName(opts.contactName);
  const hi = who ? `Oi, ${who}! Tudo bem?` : "Oi! Tudo bem?";
  const child = opts.childName?.trim() || "";
  switch (request) {
    case "FICAR_1H":
      return `${hi} Estou precisando de uma ajuda: você conseguiria ficar com ${child || "a criança"} por 1 hora? Seria muito importante para eu ter um tempinho para mim. 💙`;
    case "BUSCAR_ESCOLA":
      return `${hi} Você conseguiria buscar ${child || "a criança"} na escola para mim? Ia me ajudar muito. 💙`;
    case "CONVERSAR":
      return `${hi} Estou precisando conversar com alguém. Você tem um tempinho para mim, nem que seja por telefone? 💙`;
    case "REFEICAO":
      return `${hi} Os dias estão bem puxados por aqui. Você conseguiria me ajudar com uma refeição, fazendo ou trazendo algo para comermos? Ia me ajudar demais. 💙`;
  }
}

/**
 * Número no formato do WhatsApp (55 + DDD + número) ou null.
 * Aceita "(11) 98765-4321", "011 98765-4321", "+55 11 98765-4321".
 * Sem DDD, número de serviço ou 0800 → null.
 */
export function whatsappPhone(phone: string | null | undefined): string | null {
  let d = (phone ?? "").replace(/\D/g, "");
  if (d.startsWith("0800")) return null;
  d = d.replace(/^0+/, "");
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) return d;
  if (d.length === 10 || d.length === 11) return `55${d}`;
  return null;
}

/** Link do WhatsApp com a mensagem: para um número (wa.me/55…) ou para escolher o contato no app. */
export function whatsappUrl(waPhone: string | null | undefined, text: string): string {
  const q = `?text=${encodeURIComponent(text)}`;
  const to = waPhone && /^\d{12,13}$/.test(waPhone) ? waPhone : "";
  return `https://wa.me/${to}${q}`;
}

// ───────────────────────── Respiração ─────────────────────────

export type BreathPhase = { key: "INSPIRE" | "SEGURE" | "EXPIRE"; label: string; hint: string; seconds: number };

/** Respiração 4-4-6: soltar o ar mais devagar do que puxa ajuda a acalmar. */
export const BREATH_PHASES: readonly BreathPhase[] = [
  { key: "INSPIRE", label: "Inspire", hint: "Puxe o ar pelo nariz, devagar", seconds: 4 },
  { key: "SEGURE", label: "Segure", hint: "Segure o ar com calma", seconds: 4 },
  { key: "EXPIRE", label: "Solte o ar", hint: "Solte devagar pela boca", seconds: 6 },
];

export const BREATH_CYCLES = 5;
export const BREATH_CYCLE_SECONDS = BREATH_PHASES.reduce((s, p) => s + p.seconds, 0);
export const BREATH_TOTAL_SECONDS = BREATH_CYCLE_SECONDS * BREATH_CYCLES;

export type BreathState =
  | { done: true }
  | { done: false; cycle: number; phase: BreathPhase; phaseIndex: number; remaining: number };

/**
 * Onde o exercício está depois de `elapsedMs` (a partir do início).
 * `cycle` começa em 1; `remaining` são os segundos que faltam na fase (≥ 1).
 */
export function breathStateAt(elapsedMs: number): BreathState {
  const elapsed = Math.max(0, elapsedMs) / 1000;
  if (elapsed >= BREATH_TOTAL_SECONDS) return { done: true };
  const cycleIndex = Math.floor(elapsed / BREATH_CYCLE_SECONDS);
  let t = elapsed - cycleIndex * BREATH_CYCLE_SECONDS;
  for (let i = 0; i < BREATH_PHASES.length; i++) {
    const p = BREATH_PHASES[i];
    if (t < p.seconds) {
      return { done: false, cycle: cycleIndex + 1, phase: p, phaseIndex: i, remaining: Math.max(1, Math.ceil(p.seconds - t)) };
    }
    t -= p.seconds;
  }
  // Inalcançável (t < duração do ciclo), mas mantém o tipo seguro.
  return { done: true };
}

/** Exercício de aterramento 5-4-3-2-1. */
export const GROUNDING_STEPS = [
  { n: 5, sense: "coisas que você vê", hint: "Olhe ao redor: uma cor, um objeto, uma luz." },
  { n: 4, sense: "coisas que você sente no corpo", hint: "Os pés no chão, a roupa na pele, o encosto da cadeira." },
  { n: 3, sense: "sons que você ouve", hint: "Perto ou longe: um carro, o vento, a geladeira." },
  { n: 2, sense: "cheiros que você percebe", hint: "Se não sentir nenhum, lembre de dois cheiros de que gosta." },
  { n: 1, sense: "gosto na boca", hint: "Ou tome um gole d’água e preste atenção nele." },
] as const;
