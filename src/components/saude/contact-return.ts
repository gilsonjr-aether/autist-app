/*
 * Para onde voltar depois de cadastrar um contato aberto a partir de outra
 * tela (?voltar= em /saude/equipe/novo). Só rotas internas desta lista são
 * aceitas: nada vindo da URL vira redirect livre.
 */

export const CONTACT_RETURNS = {
  "/crianca/cartao": "Cartão",
  "/cuidar": "Cuidar de mim",
} as const;

export type ContactReturn = keyof typeof CONTACT_RETURNS;

/** Devolve a rota se estiver na lista; qualquer outra coisa vira null. */
export function safeContactReturn(value: unknown): ContactReturn | null {
  if (typeof value !== "string") return null;
  return Object.prototype.hasOwnProperty.call(CONTACT_RETURNS, value) ? (value as ContactReturn) : null;
}
