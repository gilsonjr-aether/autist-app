/*
 * Regras de gestão da família: quem pode mudar de papel, ser removido ou
 * sair sem deixar a família sem nenhum responsável principal (OWNER).
 * Puro, testado em familia-rules.test.ts. As actions chamam estas funções
 * dentro de uma transação, com a lista de membros lida na hora.
 */

import { ROLES, labelOf } from "./constants";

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

/* ───────────── O que se desfaz quando alguém perde acesso ───────────── */

/** Quem registra e edita: vê o link do calendário e cria links de relatório. */
function editsRole(role: string | null): boolean {
  return role === "OWNER" || role === "EDITOR";
}

export type AccessLoss = {
  /** Cancelar os convites pendentes que a pessoa criou (só responsável principal convida). */
  invites: boolean;
  /** Cancelar os links de relatório que a pessoa criou nas crianças da família. */
  shareLinks: boolean;
  /** Trocar o link secreto do calendário da família (a pessoa podia ver o link). */
  calendar: boolean;
};

/**
 * O que precisa ser desfeito quando alguém passa do papel `from` para `to`
 * (`to = null`: saiu ou foi removida). Convites só existem para quem é
 * responsável principal; links de relatório e o link do calendário, para
 * quem registra e edita. Quem só visualiza nunca viu o link do calendário,
 * então a saída dela não obriga a família a assinar a agenda de novo.
 */
export function accessLoss(from: string, to: string | null): AccessLoss {
  if (to === null) return { invites: true, shareLinks: true, calendar: editsRole(from) };
  const lostEdit = editsRole(from) && !editsRole(to);
  return { invites: from === "OWNER" && to !== "OWNER", shareLinks: lostEdit, calendar: lostEdit };
}

export type RevokedAccess = { invites: number; shareLinks: number; calendarRotated: boolean };

export const CALENDAR_CHANGED_TEXT =
  "O link da agenda no celular mudou: quem assina a agenda precisa assinar de novo em Agenda › Agenda no celular.";

/** Frases do que foi desfeito, para a mensagem de sucesso ("essa pessoa" ou "você"). */
export function revokedAccessText(r: RevokedAccess, isSelf = false): string {
  const who = isSelf ? "por você" : "por essa pessoa";
  const parts: string[] = [];
  if (r.invites > 0) {
    parts.push(r.invites === 1 ? `1 convite criado ${who} foi cancelado.` : `${r.invites} convites criados ${who} foram cancelados.`);
  }
  if (r.shareLinks > 0) {
    parts.push(
      r.shareLinks === 1
        ? `1 link de relatório criado ${who} foi cancelado.`
        : `${r.shareLinks} links de relatório criados ${who} foram cancelados.`
    );
  }
  if (r.calendarRotated) parts.push(CALENDAR_CHANGED_TEXT);
  return parts.join(" ");
}

/**
 * Pergunta de confirmação antes de mudar o papel de alguém (null quando o
 * papel não muda: só a relação). Mudar papel é difícil de desfazer:
 * rebaixar a si mesma tira o poder de gerenciar, e promover alguém a
 * responsável principal dá a essa pessoa o poder de remover qualquer um.
 */
export function roleChangeConfirmation(opts: {
  name: string;
  isMe: boolean;
  from: string;
  to: string;
  /** A família já tem link do calendário (então trocar o link afeta quem assina). */
  calendarLink: boolean;
}): string | null {
  const { from, to, isMe } = opts;
  if (!isRole(to) || from === to) return null;
  const name = opts.name.trim() || "esta pessoa";
  const label = labelOf(ROLES, to, "Só visualiza");
  const loss = accessLoss(from, to);
  const parts: string[] = [];

  if (isMe && from === "OWNER") {
    parts.push(
      "Deixar de ser responsável principal? Você não vai mais poder convidar, mudar o acesso nem remover pessoas, e só outra pessoa responsável principal pode desfazer isso."
    );
    if (to === "VIEWER") parts.push("Você também deixa de registrar e editar.");
  } else if (to === "OWNER") {
    parts.push(`Tornar ${name} responsável principal? ${name} vai poder convidar, mudar o acesso e remover qualquer pessoa da família, inclusive você.`);
  } else {
    parts.push(`Mudar o papel de ${name} para “${label}”?`);
    if (to === "EDITOR" && from === "VIEWER") parts.push(`${name} vai poder registrar, editar e excluir registros da família.`);
  }

  const who = isMe ? "que você criou" : "que essa pessoa criou";
  if (loss.invites) parts.push(`Os convites ${who} e que ainda esperam resposta serão cancelados.`);
  if (loss.shareLinks) parts.push(`Os links de relatório ${who} serão cancelados.`);
  if (loss.calendar && opts.calendarLink) {
    parts.push("O link da agenda no celular será trocado: quem assina a agenda vai precisar assinar de novo.");
  }
  return parts.join(" ");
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
