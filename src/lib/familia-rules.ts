/*
 * Regras de gestão da família: quem pode mudar de papel, ser removido ou
 * sair sem deixar a família sem nenhum responsável principal (OWNER).
 * Puro, testado em familia-rules.test.ts. As actions chamam estas funções
 * dentro de uma transação, com a lista de membros lida na hora.
 */

import { ROLES } from "./constants";

export type MemberLike = { userId: string; role: string };

export const LAST_OWNER_MESSAGE =
  "A família precisa de pelo menos um responsável principal. Antes, escolha outra pessoa como responsável principal.";

export function isRole(v: unknown): v is "OWNER" | "EDITOR" | "VIEWER" {
  return typeof v === "string" && ROLES.some((r) => r.value === v);
}

export function ownerCount(members: readonly MemberLike[]): number {
  return members.filter((m) => m.role === "OWNER").length;
}

/** Problema (mensagem) ao mudar o papel de `targetUserId` para `newRole`, ou null se pode. */
export function roleChangeProblem(members: readonly MemberLike[], targetUserId: string, newRole: string): string | null {
  if (!isRole(newRole)) return "Escolha um papel válido.";
  const target = members.find((m) => m.userId === targetUserId);
  if (!target) return "Esta pessoa não faz mais parte da família.";
  if (target.role === "OWNER" && newRole !== "OWNER" && ownerCount(members) <= 1) return LAST_OWNER_MESSAGE;
  return null;
}

/** Problema ao remover `targetUserId` (feito por `actorUserId`), ou null se pode. */
export function removalProblem(members: readonly MemberLike[], actorUserId: string, targetUserId: string): string | null {
  if (actorUserId === targetUserId) return "Para sair você mesma(o), use “Sair da família”.";
  const target = members.find((m) => m.userId === targetUserId);
  if (!target) return "Esta pessoa não faz mais parte da família.";
  if (target.role === "OWNER" && ownerCount(members) <= 1) return LAST_OWNER_MESSAGE;
  return null;
}

/** Problema ao sair da família, ou null se pode. */
export function leaveProblem(members: readonly MemberLike[], userId: string): string | null {
  const me = members.find((m) => m.userId === userId);
  if (!me) return "Você não faz mais parte desta família.";
  if (me.role === "OWNER" && ownerCount(members) <= 1) {
    return "Só você é responsável principal desta família. Antes de sair, escolha outra pessoa como responsável principal.";
  }
  return null;
}

export function canLeave(members: readonly MemberLike[], userId: string): boolean {
  return leaveProblem(members, userId) === null;
}

/** Inicial para o avatar da pessoa ("A" de Ana). */
export function initialOf(name: string | null | undefined): string {
  const ch = (name ?? "").trim().charAt(0);
  return ch ? ch.toLocaleUpperCase("pt-BR") : "?";
}

/** Membros em ordem: você primeiro, depois responsáveis, quem edita, quem vê; dentro do papel, por nome. */
export function sortMembers<T extends MemberLike & { name: string }>(members: readonly T[], meId: string): T[] {
  const rank: Record<string, number> = { OWNER: 0, EDITOR: 1, VIEWER: 2 };
  return members.slice().sort((a, b) => {
    if (a.userId === meId) return -1;
    if (b.userId === meId) return 1;
    const r = (rank[a.role] ?? 3) - (rank[b.role] ?? 3);
    return r !== 0 ? r : a.name.localeCompare(b.name, "pt-BR");
  });
}
