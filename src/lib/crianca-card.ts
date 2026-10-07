/*
 * Cartão de apresentação da criança: quais seções aparecem e como isso
 * fica na URL (?sem=alergias,contatos). Só guarda NOMES de seções na URL,
 * nunca conteúdo. Testado em crianca-card.test.ts.
 */

export const CARD_SECTIONS = [
  { key: "idade", label: "Idade" },
  { key: "comunicacao", label: "Como me comunico" },
  { key: "gosta", label: "Do que eu gosto" },
  { key: "incomoda", label: "O que me incomoda" },
  { key: "sensorial", label: "Meus sentidos" },
  { key: "acalma", label: "O que me acalma" },
  { key: "alergias", label: "Alergias" },
  { key: "contatos", label: "Contatos de emergência" },
] as const;

export type CardSectionKey = (typeof CARD_SECTIONS)[number]["key"];

const KEYS = new Set<string>(CARD_SECTIONS.map((s) => s.key));

export function isCardSection(v: string): v is CardSectionKey {
  return KEYS.has(v);
}

/**
 * Lê ?sem= (seções escondidas). Aceita "a,b" e também ?sem=a&sem=b.
 * Valores desconhecidos são ignorados.
 */
export function parseHiddenSections(raw: string | string[] | undefined | null): Set<CardSectionKey> {
  const parts = (Array.isArray(raw) ? raw : raw ? [raw] : []).flatMap((v) => v.split(","));
  const out = new Set<CardSectionKey>();
  for (const p of parts) {
    const k = p.trim().toLowerCase();
    if (isCardSection(k)) out.add(k);
  }
  return out;
}

/** Link do cartão escondendo estas seções (na ordem do cartão). */
export function cardHref(hidden: Iterable<string>, base = "/crianca/cartao"): string {
  const set = new Set(hidden);
  const keys = CARD_SECTIONS.map((s) => s.key).filter((k) => set.has(k));
  return keys.length ? `${base}?sem=${keys.join(",")}` : base;
}

/** Link alternando uma seção (mostra ↔ esconde). */
export function toggleSectionHref(hidden: ReadonlySet<string>, key: CardSectionKey, base = "/crianca/cartao"): string {
  const next = new Set(hidden);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return cardHref(next, base);
}

/** "Theo" + "🧩" → "Oi! Eu sou Theo 🧩" */
export function cardGreeting(name: string, emoji: string): string {
  return `Oi! Eu sou ${name} ${emoji}`.trim();
}

/** "5 anos e 2 meses" → "Tenho 5 anos e 2 meses." */
export function ageSentence(age: string): string | null {
  return age ? `Tenho ${age}.` : null;
}
