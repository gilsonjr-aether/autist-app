/*
 * Contatos da equipe e da rede de apoio: links de telefone, WhatsApp e
 * e-mail, e agrupamento por tipo. Puro, testado em saude-contacts.test.ts.
 */

import { CONTACT_KINDS, optionOf, type Option } from "./constants";

/** Só os dígitos do telefone. */
export function phoneDigits(phone: string | null | undefined): string {
  return (phone ?? "").replace(/\D/g, "");
}

/** Telefone com quantidade plausível de dígitos (8 a 13, com ou sem DDD/país). */
export function isPlausiblePhone(phone: string): boolean {
  const n = phoneDigits(phone).length;
  return n >= 8 && n <= 13;
}

/** Link para ligar: "tel:+5511987654321" (com DDI quando tem DDD) ou null. */
export function telHref(phone: string | null | undefined): string | null {
  const raw = (phone ?? "").trim();
  let d = phoneDigits(raw);
  if (d.length < 3) return null;
  if (raw.startsWith("+")) return `tel:+${d}`;
  // Números de serviço (192, 193, 0800…) ficam como estão
  if (d.length <= 9 || d.startsWith("0800")) return `tel:${d}`;
  d = d.replace(/^0+/, "");
  if (d.length === 10 || d.length === 11) return `tel:+55${d}`;
  return `tel:${d}`;
}

/**
 * Link do WhatsApp: https://wa.me/55<DDD+número>. Precisa do DDD.
 * Aceita "(11) 98765-4321", "011 98765 4321", "+55 11 98765-4321".
 * Sem DDD ou número de serviço → null.
 */
export function whatsappHref(phone: string | null | undefined): string | null {
  let d = phoneDigits(phone);
  if (d.startsWith("0800")) return null;
  d = d.replace(/^0+/, "");
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) return `https://wa.me/${d}`;
  if (d.length === 10 || d.length === 11) return `https://wa.me/55${d}`;
  return null;
}

export function mailtoHref(email: string | null | undefined): string | null {
  const e = (email ?? "").trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? `mailto:${e}` : null;
}

/** Contatos agrupados por tipo, na ordem de CONTACT_KINDS. Tipo desconhecido vai para "Outro". */
export function groupContactsByKind<T extends { kind: string; name: string }>(
  contacts: readonly T[]
): { kind: Option; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const c of contacts) {
    const k = optionOf(CONTACT_KINDS, c.kind) ? c.kind : "OUTRO";
    const list = groups.get(k) ?? [];
    list.push(c);
    groups.set(k, list);
  }
  return CONTACT_KINDS.filter((k) => groups.has(k.value)).map((k) => ({
    kind: k,
    items: (groups.get(k.value) ?? []).slice().sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
  }));
}

/** Contatos para o cartão de apresentação: responsáveis (rede de apoio) e os demais de emergência. */
export function emergencyContacts<T extends { kind: string; isEmergency: boolean; name: string }>(
  contacts: readonly T[]
): { guardians: T[]; others: T[] } {
  const em = contacts.filter((c) => c.isEmergency).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return { guardians: em.filter((c) => c.kind === "REDE_APOIO"), others: em.filter((c) => c.kind !== "REDE_APOIO") };
}
