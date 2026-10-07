/*
 * Rotinas visuais: regras puras (sem banco), usadas pelas telas /rotinas,
 * /rotina/[id] (modo criança) e pelas server actions. Testadas em
 * routines.test.ts. Pode ser importado em componentes de cliente.
 */

import { z } from "zod";
import { ROUTINE_KINDS, ROUTINE_PERIODS, optionOf, type Option } from "./constants";
import { addDays, startOfLocalDay } from "./dates";
import { DEFAULT_ROUTINE_EMOJI, isRoutineEmoji } from "./routine-emojis";

// ───────── Tipos e limites ─────────

export const ROUTINE_KIND_VALUES = ["ROTINA", "HISTORIA", "PRIMEIRO_DEPOIS"] as const;
export type RoutineKind = (typeof ROUTINE_KIND_VALUES)[number];

export const ROUTINE_PERIOD_VALUES = ["MANHA", "TARDE", "NOITE", "QUALQUER"] as const;
export type RoutinePeriod = (typeof ROUTINE_PERIOD_VALUES)[number];

export const TITLE_MAX = 60;
export const MIN_STEPS = 1;
export const MAX_STEPS = 20;
export const STEP_TEXT_MAX = 80;
export const STEP_MINUTES_MAX = 120;
/** Janela da contagem "concluída X vezes" na lista. */
export const RECENT_DAYS = 7;
/** Duas conclusões da mesma rotina em menos tempo que isso contam uma vez só (toque duplo, rede lenta). */
export const RUN_DEDUPE_MS = 60_000;

/** Rótulos fixos dos dois cartões do Primeiro / Depois. */
export const FIRST_THEN_LABELS = ["Primeiro", "Depois"] as const;

export function isRoutineKind(v: unknown): v is RoutineKind {
  return typeof v === "string" && (ROUTINE_KIND_VALUES as readonly string[]).includes(v);
}

export function isRoutinePeriod(v: unknown): v is RoutinePeriod {
  return typeof v === "string" && (ROUTINE_PERIOD_VALUES as readonly string[]).includes(v);
}

export function kindOption(kind: string): Option {
  return optionOf(ROUTINE_KINDS, kind) ?? { value: kind, label: "Rotina", emoji: "🗓️" };
}

export function periodOption(period: string): Option {
  return optionOf(ROUTINE_PERIODS, period) ?? { value: period, label: "Qualquer hora", emoji: "🕒" };
}

/** Emoji inicial de uma rotina nova, conforme o tipo. */
export function defaultEmojiForKind(kind: string): string {
  if (kind === "HISTORIA") return "📖";
  if (kind === "PRIMEIRO_DEPOIS") return "⭐";
  return DEFAULT_ROUTINE_EMOJI;
}

/** Como chamar a criança nas telas: apelido ou primeiro nome. */
export function childDisplayName(child: { name: string; nickname?: string | null }): string {
  return child.nickname?.trim() || child.name.trim().split(/\s+/)[0] || "a criança";
}

/** Primeiro valor de um searchParam (que pode vir repetido). */
export function firstParam(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

// ───────── Passos ─────────

export type StepInput = { emoji: string; text: string; minutes: number | null };

/** "passo"/"página"/"cartão" conforme o tipo de rotina. */
export function stepNoun(kind: string, plural = false): string {
  if (kind === "HISTORIA") return plural ? "páginas" : "página";
  if (kind === "PRIMEIRO_DEPOIS") return plural ? "cartões" : "cartão";
  return plural ? "passos" : "passo";
}

/** "1 passo", "5 passos", "8 páginas". */
export function stepCountLabel(kind: string, n: number): string {
  return `${n} ${stepNoun(kind, n !== 1)}`;
}

/** Nome do passo `index` (0-based) em mensagens: "passo 3", "página 2", "cartão “Depois”". */
export function stepName(kind: string, index: number): string {
  if (kind === "PRIMEIRO_DEPOIS") return `cartão “${FIRST_THEN_LABELS[index] ?? index + 1}”`;
  return `${stepNoun(kind)} ${index + 1}`;
}

/** Nome do passo com artigo certo: "do passo 3"/"da página 2", "para o…"/"para a…", "o…"/"a…". */
export function stepRef(kind: string, index: number, form: "de" | "para" | "o"): string {
  const fem = kind === "HISTORIA";
  const art = { de: fem ? "da" : "do", para: fem ? "para a" : "para o", o: fem ? "a" : "o" }[form];
  return `${art} ${stepName(kind, index)}`;
}

/** Junta espaços e quebras de linha num só espaço e tira das pontas. */
export function normalizeStepText(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

/** Minutos opcionais: aceita número ou texto numérico; vazio vira null. */
function parseMinutes(v: unknown): number | null | "invalid" {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.trim().replace(",", ".")) : NaN;
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1 || n > STEP_MINUTES_MAX) return "invalid";
  return n;
}

export type StepsResult = { ok: true; steps: StepInput[] } | { ok: false; error: string };

/**
 * Valida e normaliza a lista de passos vinda do formulário (JSON no campo
 * oculto `steps`). Regras: 1 a 20 passos; texto de 1 a 80 letras; emoji
 * válido; minutos opcionais de 1 a 120 (só em ROTINA — nos outros tipos são
 * descartados); Primeiro/Depois tem exatamente 2 cartões.
 */
export function parseSteps(raw: unknown, kind: RoutineKind): StepsResult {
  let data: unknown = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw);
    } catch {
      return { ok: false, error: "Não conseguimos ler os passos. Recarregue a página e tente de novo." };
    }
  }
  if (!Array.isArray(data)) {
    return { ok: false, error: "Não conseguimos ler os passos. Recarregue a página e tente de novo." };
  }
  if (kind === "PRIMEIRO_DEPOIS" && data.length !== 2) {
    return { ok: false, error: "O Primeiro / Depois precisa de exatamente 2 cartões: o “Primeiro” e o “Depois”." };
  }
  if (data.length < MIN_STEPS) {
    return { ok: false, error: `Adicione pelo menos 1 ${stepNoun(kind)}.` };
  }
  if (data.length > MAX_STEPS) {
    return { ok: false, error: `Use no máximo ${MAX_STEPS} ${stepNoun(kind, true)}. Sequências curtas são mais fáceis de seguir.` };
  }

  const steps: StepInput[] = [];
  for (let i = 0; i < data.length; i++) {
    const item = data[i];
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { ok: false, error: `Confira ${stepRef(kind, i, "o")}.` };
    }
    const { emoji, text, minutes } = item as Record<string, unknown>;
    const cleanText = typeof text === "string" ? normalizeStepText(text) : "";
    if (!cleanText) return { ok: false, error: `Escreva o texto ${stepRef(kind, i, "de")}.` };
    if (cleanText.length > STEP_TEXT_MAX) {
      return {
        ok: false,
        error: `O texto ${stepRef(kind, i, "de")} passou de ${STEP_TEXT_MAX} letras. Frases curtas são mais fáceis de entender.`,
      };
    }
    if (!isRoutineEmoji(emoji)) return { ok: false, error: `Escolha um emoji ${stepRef(kind, i, "para")}.` };
    const mins = parseMinutes(minutes);
    if (mins === "invalid") {
      return {
        ok: false,
        error: `O tempo ${stepRef(kind, i, "de")} precisa ser um número inteiro de 1 a ${STEP_MINUTES_MAX} minutos.`,
      };
    }
    steps.push({ emoji, text: cleanText, minutes: kind === "ROTINA" ? mins : null });
  }
  return { ok: true, steps };
}

/** Passos prontos para gravar (com posição 0..n-1). */
export function toStepRows(steps: readonly StepInput[]) {
  return steps.map((s, position) => ({ position, emoji: s.emoji, text: s.text, minutes: s.minutes }));
}

/** Soma dos minutos dos passos que têm tempo (0 quando nenhum tem). */
export function totalMinutes(steps: readonly { minutes: number | null }[]): number {
  return steps.reduce((sum, s) => sum + (s.minutes ?? 0), 0);
}

// ───────── Formulário ─────────

/** Ids vindos de formulário/URL (cuid). */
export const idString = (msg = "Rotina não encontrada.") =>
  z.string({ required_error: msg, invalid_type_error: msg }).min(1, msg).max(64, msg).regex(/^[A-Za-z0-9_-]+$/, msg);

export function isSafeId(v: unknown): v is string {
  return idString().safeParse(v).success;
}

/** Campos do formulário de rotina (os passos chegam como JSON em `steps`). */
export const routineFormSchema = z.object({
  id: idString().optional(),
  childId: idString("Escolha a criança.").optional(),
  title: z
    .string({ required_error: "Dê um nome para a rotina" })
    .transform(normalizeStepText)
    .pipe(z.string().min(1, "Dê um nome para a rotina").max(TITLE_MAX, `Use no máximo ${TITLE_MAX} letras no nome`)),
  kind: z.string({ required_error: "Escolha o tipo" }).refine(isRoutineKind, "Escolha o tipo"),
  period: z
    .string()
    .optional()
    .transform((v) => v ?? "QUALQUER")
    .refine(isRoutinePeriod, "Escolha o período"),
  emoji: z
    .string()
    .optional()
    .transform((v) => v ?? DEFAULT_ROUTINE_EMOJI)
    .refine(isRoutineEmoji, "Escolha um emoji para a rotina"),
  steps: z.string({ required_error: "Adicione pelo menos 1 passo." }).max(20_000, "Passos demais."),
});

export type RoutineFormData = {
  id?: string;
  childId?: string;
  title: string;
  kind: RoutineKind;
  period: RoutinePeriod;
  emoji: string;
  steps: StepInput[];
};

/** Valida o objeto do formulário (já lido do FormData) e os passos juntos. */
export function parseRoutineForm(obj: Record<string, unknown>): { ok: true; data: RoutineFormData } | { ok: false; error: string } {
  const r = routineFormSchema.safeParse(obj);
  if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? "Dados inválidos." };
  const kind = r.data.kind as RoutineKind;
  const steps = parseSteps(r.data.steps, kind);
  if (!steps.ok) return { ok: false, error: steps.error };
  return {
    ok: true,
    data: {
      id: r.data.id,
      childId: r.data.childId,
      title: r.data.title,
      kind,
      period: r.data.period as RoutinePeriod,
      emoji: r.data.emoji,
      steps: steps.steps,
    },
  };
}

/** Nome da cópia: "Hora do banho (cópia)", cortando o nome se passar do limite. */
export function duplicateTitle(title: string): string {
  const suffix = " (cópia)";
  const base = normalizeStepText(title).replace(/ \(cópia\)$/, "");
  return base.slice(0, TITLE_MAX - suffix.length).trimEnd() + suffix;
}

// ───────── Conclusões ─────────

/** Início (00:00 de Brasília) da janela dos últimos `days` dias, contando hoje. */
export function recentWindowStart(now: Date, days = RECENT_DAYS): Date {
  return startOfLocalDay(addDays(now, -(Math.max(1, days) - 1)));
}

/**
 * Conta conclusões por rotina entre `from` (inclusive) e `to` (exclusive).
 * Rotinas sem conclusões não aparecem no mapa (use `?? 0`).
 */
export function countCompletions(
  runs: readonly { routineId: string; completedAt: Date }[],
  from: Date,
  to: Date
): Map<string, number> {
  const out = new Map<string, number>();
  const a = from.getTime();
  const b = to.getTime();
  for (const r of runs) {
    const t = r.completedAt.getTime();
    if (t >= a && t < b) out.set(r.routineId, (out.get(r.routineId) ?? 0) + 1);
  }
  return out;
}

/** "Ainda não foi concluída nos últimos 7 dias" / "Concluída 1 vez…" / "Lida 3 vezes…". */
export function completionsLabel(kind: string, count: number, days = RECENT_DAYS): string {
  const verb = kind === "HISTORIA" ? "Lida" : "Concluída";
  const window = days === 7 ? "nos últimos 7 dias" : `nos últimos ${days} dias`;
  if (count <= 0) return kind === "HISTORIA" ? `Ainda não foi lida ${window}` : `Ainda não foi concluída ${window}`;
  return `${verb} ${count} ${count === 1 ? "vez" : "vezes"} ${window}`;
}

/** Ajusta o que o aparelho mandou ao total real de passos da rotina. */
export function clampRun(stepsDone: number, stepsTotal: number): { stepsDone: number; stepsTotal: number } {
  const total = Math.max(0, Math.floor(stepsTotal));
  const done = Number.isFinite(stepsDone) ? Math.min(total, Math.max(0, Math.floor(stepsDone))) : total;
  return { stepsDone: done, stepsTotal: total };
}

/** A última conclusão gravada foi há tão pouco tempo que esta é repetida? */
export function isDuplicateRun(lastCompletedAt: Date | null | undefined, now: Date, windowMs = RUN_DEDUPE_MS): boolean {
  if (!lastCompletedAt) return false;
  const diff = now.getTime() - lastCompletedAt.getTime();
  return diff >= 0 && diff < windowMs;
}

export const runInputSchema = z.object({
  routineId: idString(),
  stepsDone: z.number().int().min(0).max(MAX_STEPS),
});

// ───────── Lista agrupada ─────────

export type RoutineGroup<T> = { key: string; title: string; emoji: string; hint?: string; items: T[] };

/**
 * Agrupa para a tela /rotinas: rotinas passo a passo por período do dia
 * (Manhã, Tarde, Noite, Qualquer hora) e depois Histórias sociais e
 * Primeiro / Depois. Grupos vazios saem; dentro do grupo, ordem alfabética.
 */
export function groupRoutines<T extends { kind: string; period: string; title: string }>(routines: readonly T[]): RoutineGroup<T>[] {
  const byTitle = (a: T, b: T) => a.title.localeCompare(b.title, "pt-BR", { sensitivity: "base" });
  const groups: RoutineGroup<T>[] = [];
  const steps = routines.filter((r) => !isRoutineKind(r.kind) || r.kind === "ROTINA");
  for (const p of ROUTINE_PERIODS) {
    const items = steps.filter((r) => (isRoutinePeriod(r.period) ? r.period : "QUALQUER") === p.value).sort(byTitle);
    if (items.length) groups.push({ key: `ROTINA-${p.value}`, title: p.label, emoji: p.emoji, items });
  }
  const stories = routines.filter((r) => r.kind === "HISTORIA").sort(byTitle);
  if (stories.length) {
    groups.push({ key: "HISTORIA", title: "Histórias sociais", emoji: kindOption("HISTORIA").emoji ?? "📖", items: stories });
  }
  const firstThen = routines.filter((r) => r.kind === "PRIMEIRO_DEPOIS").sort(byTitle);
  if (firstThen.length) {
    groups.push({ key: "PRIMEIRO_DEPOIS", title: "Primeiro / Depois", emoji: kindOption("PRIMEIRO_DEPOIS").emoji ?? "➡️", items: firstThen });
  }
  return groups;
}

// ───────── Modo criança ─────────

/** Texto lido em voz alta para um passo. */
export function speechText(kind: string, steps: readonly { text: string }[], index: number): string {
  if (kind === "PRIMEIRO_DEPOIS") {
    const [first, then] = steps;
    if (index === 1 && then) return `Agora: ${then.text}.`;
    return [first ? `Primeiro: ${first.text}.` : "", then ? `Depois: ${then.text}.` : ""].filter(Boolean).join(" ");
  }
  return steps[index]?.text ?? "";
}

/** Próximo passo ainda não feito depois de `from` (dá a volta); -1 quando todos estão feitos. */
export function nextPendingIndex(done: readonly boolean[], from: number): number {
  const n = done.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (!done[i]) return i;
  }
  return -1;
}

/** Quanto do tempo do passo já passou (0..1) — para a barra que esvazia. */
export function timerFraction(elapsedMs: number, minutes: number): number {
  const total = minutes * 60_000;
  if (total <= 0) return 1;
  return Math.min(1, Math.max(0, elapsedMs / total));
}

/** "4:05" (min:seg) do tempo que falta. */
export function formatRemaining(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
