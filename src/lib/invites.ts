/*
 * Convites para a família: validade, situação do convite, endereço do link
 * e a mensagem pronta para o WhatsApp. Puro (sem banco e sem "server-only").
 * Testado em invites.test.ts.
 *
 * O token do link só existe na mão de quem convidou: o banco guarda o
 * SHA-256 dele (Invite.tokenHash). Por isso o link aparece uma única vez.
 */

import { addDays, formatDayMonth } from "./dates";
import { ROLES, labelOf, type Option } from "./constants";

/** Por quantos dias o convite funciona. */
export const INVITE_DAYS = 7;

/** Limite de convites pendentes por família (evita lixo e abuso). */
export const MAX_PENDING_INVITES = 20;

export type InviteRole = "EDITOR" | "VIEWER";

/** Papéis que podem ser dados por convite. "Responsável principal" só por mudança de papel. */
export const INVITE_ROLES = ROLES.filter((r) => r.value !== "OWNER") as readonly Option[];

export function isInviteRole(v: unknown): v is InviteRole {
  return v === "EDITOR" || v === "VIEWER";
}

/** Papel efetivo ao aceitar: qualquer valor estranho no banco vira "só visualiza". */
export function inviteRoleOf(v: string | null | undefined): InviteRole {
  return v === "EDITOR" ? "EDITOR" : "VIEWER";
}

/** O que cada papel pode fazer, em frase curta para explicar na hora de convidar e de aceitar. */
export const ROLE_DETAILS: Record<string, string> = {
  OWNER: "Pode tudo: registrar, editar, convidar pessoas e mudar o acesso de cada uma.",
  EDITOR: "Vê tudo e também registra e edita: diário, agenda, rotinas e saúde.",
  VIEWER: "Vê a agenda, o diário, as rotinas e a saúde, sem mudar nada.",
};

/** Complemento de "convidou você para acompanhar a Família de Theo como …". */
export const ROLE_AS: Record<string, string> = {
  OWNER: "responsável principal",
  EDITOR: "alguém que pode registrar e editar",
  VIEWER: "alguém que só visualiza",
};

export function roleAs(role: string): string {
  return ROLE_AS[role] ?? ROLE_AS.VIEWER;
}

export function roleLabel(role: string): string {
  return labelOf(ROLES, role, "Só visualiza");
}

/** Data em que um convite criado agora deixa de funcionar. */
export function inviteExpiry(now: Date = new Date()): Date {
  return addDays(now, INVITE_DAYS);
}

/**
 * Token com cara de token (base64url de randomToken()). Recusa antes de
 * consultar o banco qualquer coisa que não possa ser um convite.
 */
export function isPlausibleInviteToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{16,128}$/.test(token);
}

export type InviteStatus = "VALIDO" | "USADO" | "CANCELADO" | "EXPIRADO";

export function inviteStatus(
  invite: { usedAt: Date | null; revokedAt: Date | null; expiresAt: Date },
  now: Date = new Date()
): InviteStatus {
  if (invite.usedAt) return "USADO";
  if (invite.revokedAt) return "CANCELADO";
  if (invite.expiresAt.getTime() <= now.getTime()) return "EXPIRADO";
  return "VALIDO";
}

/** Textos da página pública quando o convite não pode ser usado. */
export const INVITE_PROBLEM_TEXT: Record<Exclude<InviteStatus, "VALIDO"> | "INVALIDO", { title: string; text: string }> = {
  INVALIDO: {
    title: "Convite não encontrado",
    text: "Confira se o link foi copiado inteiro. Se continuar assim, peça um novo convite para quem enviou.",
  },
  USADO: {
    title: "Este convite já foi usado",
    text: "Cada convite vale para uma pessoa. Se você ainda precisa entrar na família, peça um novo convite para quem enviou.",
  },
  CANCELADO: {
    title: "Este convite foi cancelado",
    text: "Quem convidou cancelou este link. Se você ainda precisa entrar na família, peça um novo convite.",
  },
  EXPIRADO: {
    title: "Este convite expirou",
    text: `Os convites funcionam por ${INVITE_DAYS} dias. Peça um novo convite para quem enviou — leva um minuto.`,
  },
};

/** Mensagem curta para quando a action encontra o convite indisponível. */
export function inviteProblemMessage(status: Exclude<InviteStatus, "VALIDO"> | "INVALIDO"): string {
  return `${INVITE_PROBLEM_TEXT[status].title}. ${INVITE_PROBLEM_TEXT[status].text}`;
}

/**
 * Origem do app a partir dos cabeçalhos (x-forwarded-proto + host).
 * Só aceita host com cara de host e protocolo http/https; sem protocolo
 * informado, usa https (http só para localhost). Sem host confiável → null.
 */
export function buildOrigin(proto: string | null | undefined, host: string | null | undefined): string | null {
  const h = (host ?? "").split(",")[0].trim().toLowerCase();
  if (!h || !/^[a-z0-9.-]+(:\d{1,5})?$/.test(h)) return null;
  const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(h);
  const p = (proto ?? "").split(",")[0].trim().toLowerCase();
  const scheme = p === "https" || p === "http" ? p : isLocal ? "http" : "https";
  return `${scheme}://${h}`;
}

export function inviteUrl(origin: string, token: string): string {
  return `${origin}/convite/${token}`;
}

function firstWord(name: string | null | undefined): string {
  return (name ?? "").trim().split(/\s+/)[0] ?? "";
}

/** Como chamar quem recebe: até duas palavras inteiras ("Vó Maria", "Fono Ana"), senão o primeiro nome. */
function greeting(label: string | null | undefined): string {
  const words = (label ?? "").trim().split(/\s+/).filter(Boolean);
  return words.length <= 2 ? words.join(" ") : words[0];
}

/**
 * Mensagem pronta para mandar o convite. Sem dado de saúde: só quem
 * convidou, o nome da família, o tipo de acesso, a validade e o link.
 */
export function inviteMessage(opts: {
  label?: string | null;
  inviterName: string;
  familyName: string;
  role: string;
  url: string;
  expiresAt: Date;
}): string {
  const who = greeting(opts.label);
  const hi = who ? `Oi, ${who}!` : "Oi!";
  const inviter = firstWord(opts.inviterName) || "Alguém da família";
  const access =
    inviteRoleOf(opts.role) === "EDITOR"
      ? "Você vai poder ver e também registrar o dia a dia."
      : "Você vai poder acompanhar tudo, só visualizando.";
  return [
    `${hi} ${inviter} convidou você para acompanhar a ${opts.familyName} no Caminho Azul, o app onde organizamos a agenda, as rotinas e o cuidado do dia a dia.`,
    access,
    `Para entrar, abra o link (vale até ${formatDayMonth(opts.expiresAt)}):`,
    opts.url,
  ].join("\n");
}

/** Link do WhatsApp sem número: a pessoa escolhe o contato dentro do app. */
export function inviteWhatsappUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
