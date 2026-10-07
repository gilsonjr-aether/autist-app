/*
 * Regras puras dos documentos da criança (testadas em documents.test.ts):
 * situação da validade, ordem por urgência e checklist dos documentos que
 * costumam ser pedidos.
 *
 * `expiresAt` guarda o início do dia (Brasília) da data de validade. O
 * documento vale ATÉ esse dia, inclusive: vence no dia seguinte.
 */

import { DAY_MS, formatDate, parseLocalDate, toLocalDateInput } from "./dates";

/** Aviso de "vence em breve" a partir de quantos dias antes. */
export const EXPIRY_WARNING_DAYS = 30;

export type DocStatusKind = "VENCIDO" | "VENCE_EM_BREVE" | "EM_DIA" | "SEM_VALIDADE";

export type DocStatus = {
  kind: DocStatusKind;
  /** Dias até a validade (negativo = já venceu). null sem validade. */
  days: number | null;
  /** Rótulo curto: "Vencido", "Vence em 12 dias", "Em dia", "Sem validade". */
  label: string;
  /** Frase complementar: "Venceu há 3 dias", "Vale até 10/12/2026". */
  detail: string;
  tone: "neg" | "warn" | "pos" | "muted";
  emoji: string;
};

/** Diferença em dias locais (Brasília) entre o dia de `date` e o dia de `now`. */
export function daysUntil(date: Date, now: Date): number {
  const a = parseLocalDate(toLocalDateInput(date)).getTime();
  const b = parseLocalDate(toLocalDateInput(now)).getTime();
  return Math.round((a - b) / DAY_MS);
}

export function docStatus(expiresAt: Date | null | undefined, now: Date = new Date()): DocStatus {
  if (!expiresAt) {
    return { kind: "SEM_VALIDADE", days: null, label: "Sem validade", detail: "Sem data de validade", tone: "muted", emoji: "📁" };
  }
  const days = daysUntil(expiresAt, now);
  if (days < 0) {
    const ago = -days;
    return {
      kind: "VENCIDO",
      days,
      label: "Vencido",
      detail: ago === 1 ? "Venceu ontem" : `Venceu há ${ago} dias`,
      tone: "neg",
      emoji: "🔴",
    };
  }
  if (days <= EXPIRY_WARNING_DAYS) {
    const label = days === 0 ? "Vence hoje" : days === 1 ? "Vence amanhã" : `Vence em ${days} dias`;
    return { kind: "VENCE_EM_BREVE", days, label, detail: `Vale até ${formatDate(expiresAt)}`, tone: "warn", emoji: "🟡" };
  }
  return { kind: "EM_DIA", days, label: "Em dia", detail: `Vale até ${formatDate(expiresAt)}`, tone: "pos", emoji: "🟢" };
}

/** Vencido ou vencendo em até 30 dias. */
export function needsAttention(expiresAt: Date | null | undefined, now: Date = new Date()): boolean {
  const k = docStatus(expiresAt, now).kind;
  return k === "VENCIDO" || k === "VENCE_EM_BREVE";
}

const RANK: Record<DocStatusKind, number> = { VENCIDO: 0, VENCE_EM_BREVE: 1, EM_DIA: 2, SEM_VALIDADE: 3 };

/**
 * Ordem por urgência: vencidos (o que venceu há mais tempo primeiro),
 * vencendo (o mais próximo primeiro), em dia e, por fim, sem validade
 * (por título).
 */
export function sortByUrgency<T extends { expiresAt: Date | null; title: string }>(docs: readonly T[], now: Date = new Date()): T[] {
  return docs
    .map((d) => ({ d, s: docStatus(d.expiresAt, now) }))
    .sort((a, b) => {
      const r = RANK[a.s.kind] - RANK[b.s.kind];
      if (r !== 0) return r;
      if (a.s.days !== null && b.s.days !== null && a.s.days !== b.s.days) return a.s.days - b.s.days;
      return a.d.title.localeCompare(b.d.title, "pt-BR");
    })
    .map((x) => x.d);
}

/** Contagem por situação (para o resumo no topo). */
export function statusCounts(docs: readonly { expiresAt: Date | null }[], now: Date = new Date()): Record<DocStatusKind, number> {
  const out: Record<DocStatusKind, number> = { VENCIDO: 0, VENCE_EM_BREVE: 0, EM_DIA: 0, SEM_VALIDADE: 0 };
  for (const d of docs) out[docStatus(d.expiresAt, now).kind]++;
  return out;
}

/* ───────────── Checklist ───────────── */

/** Documentos que costumam ser pedidos (CIPTEA, BPC, plano, escola). */
export const ESSENTIAL_DOCS: readonly { kind: string; hint: string }[] = [
  { kind: "LAUDO", hint: "Costuma ser pedido para CIPTEA, BPC, plano de saúde e escola." },
  { kind: "RELATORIO_TERAPIA", hint: "Plano de saúde e escola costumam pedir relatórios atualizados." },
  { kind: "RECEITA", hint: "Receitas têm prazo de validade. Anote para não ficar sem." },
  { kind: "CIPTEA", hint: "Carteira de identificação da pessoa com autismo." },
  { kind: "CARTEIRINHA_PLANO", hint: "Número e validade da carteirinha do plano." },
  { kind: "PEI", hint: "Plano de ensino individualizado, feito com a escola." },
];

export type ChecklistItem = {
  kind: string;
  hint: string;
  /** Quantos documentos deste tipo estão cadastrados. */
  count: number;
  /** Situação mais urgente entre os documentos deste tipo (null se não há nenhum). */
  status: DocStatus | null;
};

export function checklist(docs: readonly { kind: string; expiresAt: Date | null; title: string }[], now: Date = new Date()): ChecklistItem[] {
  return ESSENTIAL_DOCS.map(({ kind, hint }) => {
    const mine = docs.filter((d) => d.kind === kind);
    if (mine.length === 0) return { kind, hint, count: 0, status: null };
    // Um documento em dia (ou sem validade) cobre o tipo; se nenhum estiver, mostra o que vale por mais tempo.
    const statuses = mine.map((d) => docStatus(d.expiresAt, now));
    const ok = statuses.filter((s) => s.kind === "EM_DIA" || s.kind === "SEM_VALIDADE");
    const status = ok.length
      ? ok.sort((a, b) => (b.days ?? Infinity) - (a.days ?? Infinity))[0]
      : statuses.sort((a, b) => (b.days ?? 0) - (a.days ?? 0))[0];
    return { kind, hint, count: mine.length, status };
  });
}
