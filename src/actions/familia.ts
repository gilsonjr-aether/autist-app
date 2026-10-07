"use server";

import { z } from "zod";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ACTIVE_CHILD_COOKIE, AccessError, actionError, requireFamily, type ActionState } from "@/lib/access";
import { destroySession, requireUser } from "@/lib/auth";
import { randomToken, sha256 } from "@/lib/crypto";
import { audit } from "@/lib/audit";
import { RELATIONS, labelOf } from "@/lib/constants";
import { oneOf, parseForm, text } from "@/lib/forms";
import {
  MAX_PENDING_INVITES,
  buildOrigin,
  inviteExpiry,
  inviteMessage,
  inviteProblemMessage,
  inviteRoleOf,
  inviteStatus,
  inviteUrl,
  inviteWhatsappUrl,
  isInviteRole,
  isPlausibleInviteToken,
  roleLabel,
} from "@/lib/invites";
import { leaveProblem, removalProblem, roleChangeProblem } from "@/lib/familia-rules";

/*
 * Família: nome, pessoas e papéis, convites e saída.
 * Gestão (renomear, convidar, mudar papel, remover) exige OWNER na família
 * ATIVA; tudo é buscado com familyId do contexto (nunca só pelo id).
 * Mudanças de papel, remoções e saídas rodam em transação serializável para
 * que a família nunca fique sem nenhum responsável principal.
 */

const FAMILY_PATH = "/familia";

const idStr = (msg = "Registro inválido.") =>
  z.string({ required_error: msg, invalid_type_error: msg }).min(1, msg).max(64, msg).regex(/^[A-Za-z0-9_-]+$/, msg);

const SERIALIZABLE = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable } as const;

/** Conflito de transação serializável (duas mudanças ao mesmo tempo). */
function isWriteConflict(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034";
}

const CONFLICT_MESSAGE = "Outra pessoa mudou a família agora mesmo. Confira a lista e tente de novo.";

function revalidateFamily() {
  revalidatePath(FAMILY_PATH);
}

async function clearActiveChild() {
  const store = await cookies();
  store.delete(ACTIVE_CHILD_COOKIE);
}

// ───────────────────────── Nome da família ─────────────────────────

const renameSchema = z.object({ name: text(60, "Escreva o nome da família") });

export async function renameFamily(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(renameSchema, fd);
    if (!p.ok) return { error: p.error };
    const ctx = await requireFamily("OWNER");
    if (p.data.name === ctx.family.name) return { ok: "O nome continua o mesmo." };
    await prisma.family.update({ where: { id: ctx.family.id }, data: { name: p.data.name } });
    await audit(ctx, "UPDATE", "Family", ctx.family.id, "Nome da família alterado");
    revalidateFamily();
    revalidatePath("/", "layout"); // o nome aparece no menu
    return { ok: "Nome da família atualizado." };
  } catch (e) {
    return actionError(e);
  }
}

// ───────────────────────── Convites ─────────────────────────

export type InviteState =
  | {
      error?: string;
      url?: string;
      label?: string;
      role?: string;
      expiresAt?: string;
      whatsappUrl?: string;
    }
  | undefined;

const inviteSchema = z.object({
  label: text(60, "Escreva o nome de quem vai receber o convite"),
  relation: oneOf(RELATIONS, "Escolha qual é a relação com a família").optional(),
  role: z.string({ required_error: "Escolha o que a pessoa vai poder fazer" }).refine(isInviteRole, "Escolha o que a pessoa vai poder fazer"),
});

/** Cria um convite. O link completo só é devolvido agora, uma vez (o banco guarda o hash). */
export async function createInvite(_prev: InviteState, fd: FormData): Promise<InviteState> {
  try {
    const p = parseForm(inviteSchema, fd);
    if (!p.ok) return { error: p.error };
    const ctx = await requireFamily("OWNER");
    const now = new Date();

    const pending = await prisma.invite.count({
      where: { familyId: ctx.family.id, usedAt: null, revokedAt: null, expiresAt: { gt: now } },
    });
    if (pending >= MAX_PENDING_INVITES) {
      return { error: `Já existem ${MAX_PENDING_INVITES} convites esperando resposta. Cancele os que não vai usar para criar outro.` };
    }

    const h = await headers();
    const origin = buildOrigin(h.get("x-forwarded-proto"), h.get("host") ?? h.get("x-forwarded-host"));
    if (!origin) return { error: "Não foi possível montar o endereço do convite agora. Recarregue a página e tente de novo." };

    const role = inviteRoleOf(p.data.role);
    const token = randomToken();
    const expiresAt = inviteExpiry(now);
    const row = await prisma.invite.create({
      data: {
        familyId: ctx.family.id,
        tokenHash: sha256(token),
        role,
        relation: p.data.relation ?? null,
        label: p.data.label,
        createdById: ctx.user.id,
        expiresAt,
      },
      select: { id: true },
    });
    const who = p.data.relation ? labelOf(RELATIONS, p.data.relation) : "pessoa";
    await audit(ctx, "INVITE", "Invite", row.id, `Convite para ${who} (${roleLabel(role).toLowerCase()})`);
    revalidateFamily();

    const url = inviteUrl(origin, token);
    const message = inviteMessage({
      label: p.data.label,
      inviterName: ctx.user.name,
      familyName: ctx.family.name,
      role,
      url,
      expiresAt,
    });
    return { url, label: p.data.label, role, expiresAt: expiresAt.toISOString(), whatsappUrl: inviteWhatsappUrl(message) };
  } catch (e) {
    return actionError(e);
  }
}

const idOnly = z.object({ id: idStr() });

/** Cancela um convite pendente: o link para de funcionar. */
export async function revokeInvite(fd: FormData): Promise<void> {
  let target = `${FAMILY_PATH}?cancelado=1`;
  try {
    const p = parseForm(idOnly, fd);
    if (!p.ok) {
      target = `${FAMILY_PATH}?erro=1`;
    } else {
      const ctx = await requireFamily("OWNER");
      const r = await prisma.invite.updateMany({
        where: { id: p.data.id, familyId: ctx.family.id, usedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (r.count === 1) {
        await audit(ctx, "REVOKE", "Invite", p.data.id, "Convite cancelado");
        revalidateFamily();
      } else {
        target = `${FAMILY_PATH}?erro=convite`;
      }
    }
  } catch (e) {
    if (e instanceof AccessError) {
      target = `${FAMILY_PATH}?erro=permissao`;
    } else {
      actionError(e); // re-lança redirect do Next; registra o resto
      target = `${FAMILY_PATH}?erro=1`;
    }
  }
  redirect(target);
}

// ───────────────────────── Pessoas e papéis ─────────────────────────

const roleSchema = z.object({
  memberId: idStr("Pessoa não encontrada."),
  role: z.string({ required_error: "Escolha um papel" }),
  relation: oneOf(RELATIONS, "Escolha a relação com a família").optional(),
});

/** OWNER muda o papel (e a relação) de alguém, sem deixar a família sem responsável principal. */
export async function changeMemberRole(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(roleSchema, fd);
    if (!p.ok) return { error: p.error };
    const ctx = await requireFamily("OWNER");
    const familyId = ctx.family.id;

    const result = await prisma.$transaction(async (tx) => {
      const members = await tx.membership.findMany({ where: { familyId }, select: { id: true, userId: true, role: true, relation: true } });
      const target = members.find((m) => m.id === p.data.memberId);
      if (!target) return { error: "Esta pessoa não faz mais parte da família." } as const;
      const problem = roleChangeProblem(members, target.userId, p.data.role);
      if (problem) return { error: problem } as const;
      const relation = p.data.relation ?? target.relation;
      const roleChanged = target.role !== p.data.role;
      const relationChanged = relation !== target.relation;
      if (!roleChanged && !relationChanged) return { unchanged: true } as const;
      await tx.membership.update({ where: { id: target.id }, data: { role: p.data.role, relation } });
      return { targetUserId: target.userId, roleChanged, relationChanged } as const;
    }, SERIALIZABLE);

    if ("error" in result) return { error: result.error };
    if ("unchanged" in result) return { ok: "Nada mudou." };
    if (result.roleChanged) {
      await audit(ctx, "ROLE", "Membership", result.targetUserId, `Papel alterado para ${roleLabel(p.data.role).toLowerCase()}`);
    } else {
      await audit(ctx, "UPDATE", "Membership", result.targetUserId, "Relação com a família alterada");
    }
    revalidateFamily();
    if (result.targetUserId === ctx.user.id) revalidatePath("/", "layout");
    return { ok: result.roleChanged ? `Pronto: agora “${roleLabel(p.data.role)}”.` : "Relação atualizada." };
  } catch (e) {
    if (isWriteConflict(e)) return { error: CONFLICT_MESSAGE };
    return actionError(e);
  }
}

const memberSchema = z.object({ memberId: idStr("Pessoa não encontrada.") });

/** OWNER remove alguém da família. Os convites pendentes criados por essa pessoa são cancelados. */
export async function removeMember(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(memberSchema, fd);
    if (!p.ok) return { error: p.error };
    const ctx = await requireFamily("OWNER");
    const familyId = ctx.family.id;

    const result = await prisma.$transaction(async (tx) => {
      const members = await tx.membership.findMany({ where: { familyId }, select: { id: true, userId: true, role: true } });
      const target = members.find((m) => m.id === p.data.memberId);
      if (!target) return { error: "Esta pessoa não faz mais parte da família." } as const;
      const problem = removalProblem(members, ctx.user.id, target.userId);
      if (problem) return { error: problem } as const;
      await tx.membership.delete({ where: { id: target.id } });
      await tx.invite.updateMany({
        where: { familyId, createdById: target.userId, usedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.user.updateMany({ where: { id: target.userId, activeFamilyId: familyId }, data: { activeFamilyId: null } });
      return { targetUserId: target.userId } as const;
    }, SERIALIZABLE);

    if ("error" in result) return { error: result.error };
    await audit(ctx, "REMOVE", "Membership", result.targetUserId, "Pessoa removida da família");
    revalidateFamily();
  } catch (e) {
    if (isWriteConflict(e)) return { error: CONFLICT_MESSAGE };
    return actionError(e);
  }
  redirect(`${FAMILY_PATH}?removido=1`);
}

const leaveSchema = z.object({ familyId: idStr("Família não encontrada.") });

/** Qualquer pessoa sai da família ativa — menos quem é o último responsável principal. */
export async function leaveFamily(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(leaveSchema, fd);
    if (!p.ok) return { error: p.error };
    const ctx = await requireFamily();
    // A tela mostra uma família; se outra aba trocou a família ativa, não sai da errada.
    if (p.data.familyId !== ctx.family.id) {
      return { error: "A família ativa mudou em outra tela. Recarregue a página e tente de novo." };
    }
    const familyId = ctx.family.id;
    const userId = ctx.user.id;

    const result = await prisma.$transaction(async (tx) => {
      const members = await tx.membership.findMany({ where: { familyId }, select: { id: true, userId: true, role: true } });
      const problem = leaveProblem(members, userId);
      if (problem) return { error: problem } as const;
      const me = members.find((m) => m.userId === userId)!;
      await tx.membership.delete({ where: { id: me.id } });
      await tx.invite.updateMany({
        where: { familyId, createdById: userId, usedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      const next = await tx.membership.findFirst({ where: { userId }, orderBy: { createdAt: "asc" }, select: { familyId: true } });
      await tx.user.update({ where: { id: userId }, data: { activeFamilyId: next?.familyId ?? null } });
      return { ok: true } as const;
    }, SERIALIZABLE);

    if ("error" in result) return { error: result.error };
    await audit(ctx, "LEAVE", "Membership", userId, "Saiu da família");
    await clearActiveChild();
    revalidatePath("/", "layout");
  } catch (e) {
    if (isWriteConflict(e)) return { error: CONFLICT_MESSAGE };
    return actionError(e);
  }
  redirect("/");
}

// ───────────────────────── Aceitar convite (página pública) ─────────────────────────

/**
 * Aceita o convite com a conta logada: cria o vínculo com o papel do
 * convite (sem duplicar se a pessoa já participa), marca o convite como
 * usado e deixa essa família ativa.
 */
export async function acceptInvite(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    const token = fd.get("token");
    if (!isPlausibleInviteToken(token)) return { error: inviteProblemMessage("INVALIDO") };
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const invite = await tx.invite.findUnique({
        where: { tokenHash: sha256(token) },
        select: { id: true, familyId: true, role: true, relation: true, usedAt: true, revokedAt: true, expiresAt: true },
      });
      if (!invite) return { error: inviteProblemMessage("INVALIDO") } as const;
      const existing = await tx.membership.findUnique({
        where: { userId_familyId: { userId: user.id, familyId: invite.familyId } },
        select: { id: true },
      });
      if (existing) {
        // Já participa: não duplica nem gasta o convite (ele pode ser de outra pessoa).
        await tx.user.update({ where: { id: user.id }, data: { activeFamilyId: invite.familyId } });
        return { familyId: invite.familyId, joined: false, role: null } as const;
      }
      const status = inviteStatus(invite, now);
      if (status !== "VALIDO") return { error: inviteProblemMessage(status) } as const;
      // Marca como usado só se ainda estiver livre (protege contra dois aceites ao mesmo tempo).
      const claimed = await tx.invite.updateMany({
        where: { id: invite.id, usedAt: null, revokedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now, usedById: user.id },
      });
      if (claimed.count !== 1) return { error: inviteProblemMessage("USADO") } as const;
      const role = inviteRoleOf(invite.role);
      await tx.membership.create({
        data: { userId: user.id, familyId: invite.familyId, role, relation: invite.relation },
      });
      await tx.user.update({ where: { id: user.id }, data: { activeFamilyId: invite.familyId } });
      return { familyId: invite.familyId, joined: true, role } as const;
    });

    if ("error" in result) return { error: result.error };
    if (result.joined && result.role) {
      await audit(
        { user, family: { id: result.familyId } },
        "JOIN",
        "Membership",
        user.id,
        `Entrou pelo convite (${roleLabel(result.role).toLowerCase()})`
      );
    }
    await clearActiveChild();
    revalidatePath("/", "layout");
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      // Vínculo criado por outro aceite simultâneo da mesma conta: já está dentro.
      redirect("/");
    }
    return actionError(e);
  }
  redirect("/");
}

/** "Não é você?": encerra a sessão e volta para o mesmo convite para entrar com outra conta. */
export async function signOutForInvite(fd: FormData): Promise<void> {
  const token = fd.get("token");
  await destroySession();
  redirect(isPlausibleInviteToken(token) ? `/convite/${token}` : "/login");
}
