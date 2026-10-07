"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { actionError, type ActionState } from "@/lib/access";
import {
  createSession,
  destroySession,
  hashPassword,
  passwordProblem,
  requireUser,
  verifyPassword,
  type CurrentUser,
} from "@/lib/auth";
import { checkPasswordAttempt, checkTotpAttempt, recordLogin } from "@/lib/security";
import { encrypt, randomToken } from "@/lib/crypto";
import { generateTotpSecret } from "@/lib/totp";
import { audit } from "@/lib/audit";
import { parseForm } from "@/lib/forms";
import {
  isDeleteConfirmation,
  isTheme,
  isTotpCodeFormat,
  newPasswordMismatch,
  normalizeTotpCode,
  parseIdList,
  planAccountDeletion,
  sameIdSet,
} from "@/lib/account";

/*
 * Segurança, privacidade e conta. Tudo aqui é da PRÓPRIA conta: cada action
 * começa com requireUser() e só mexe em `user.id` da sessão. Ações sensíveis
 * (trocar senha ou e-mail, ligar/desligar a verificação em duas etapas,
 * excluir a conta) pedem a senha atual; erros de senha contam para o
 * bloqueio temporário, como no login. Nada de senha, código ou e-mail vai
 * para o audit.
 */

const SECURITY_PATH = "/seguranca";
const TOTP_PATH = "/seguranca/duas-etapas";
const ACCESS_PATH = "/seguranca/acessos";

/** Senhas são lidas como vieram (sem trim), igual ao cadastro e ao login. */
function raw(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
}

function revalidateSecurity() {
  revalidatePath(SECURITY_PATH, "layout");
}

function isWriteConflict(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034";
}

function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

/**
 * Confere a senha atual antes de uma mudança sensível, com limite atômico de
 * tentativas (5 erradas bloqueiam por 15 minutos, como no login). Quem chama
 * zera o contador (clearFailures) só quando a ação inteira der certo.
 */
async function confirmPassword(user: CurrentUser, password: string): Promise<string | null> {
  return checkPasswordAttempt(user, password);
}

// ───────────────────────── Senha ─────────────────────────

/** Troca a senha, derruba os outros aparelhos e mantém este conectado. */
export async function changePassword(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    const current = raw(fd, "currentPassword");
    const next = raw(fd, "newPassword");
    const confirm = raw(fd, "confirmPassword");
    if (!current) return { error: "Digite sua senha atual." };
    if (!next) return { error: "Digite a nova senha." };
    const problem = passwordProblem(next) ?? newPasswordMismatch(current, next, confirm);
    if (problem) return { error: problem };
    const wrong = await confirmPassword(user, current);
    if (wrong) return { error: wrong };

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await hashPassword(next),
        sessionVersion: { increment: 1 },
        failedLogins: 0,
        lockedUntil: null,
      },
      select: { id: true, sessionVersion: true },
    });
    await createSession(updated);
    await audit({ user }, "PASSWORD", "User", user.id, "Senha alterada");
    revalidateSecurity();
    return { ok: "Senha trocada! Os outros aparelhos foram desconectados. Este continua conectado." };
  } catch (e) {
    return actionError(e);
  }
}

// ───────────────────────── Verificação em duas etapas ─────────────────────────

/** Gera um segredo novo (ainda desligado) para mostrar o QR code. */
export async function startTotpSetup(_fd: FormData): Promise<void> {
  let target = TOTP_PATH;
  try {
    const user = await requireUser();
    if (!user.totpEnabled) {
      // updateMany com totpEnabled=false: nunca troca o segredo de uma verificação já ligada
      await prisma.user.updateMany({
        where: { id: user.id, totpEnabled: false },
        data: { totpSecret: encrypt(generateTotpSecret()) },
      });
      revalidateSecurity();
    }
  } catch (e) {
    actionError(e);
    target = `${TOTP_PATH}?erro=1`;
  }
  redirect(target);
}

/** Desiste da configuração: apaga o segredo que ainda não foi confirmado. */
export async function cancelTotpSetup(_fd: FormData): Promise<void> {
  let target = TOTP_PATH;
  try {
    const user = await requireUser();
    await prisma.user.updateMany({ where: { id: user.id, totpEnabled: false }, data: { totpSecret: null } });
    revalidateSecurity();
  } catch (e) {
    actionError(e);
    target = `${TOTP_PATH}?erro=1`;
  }
  redirect(target);
}

/** Liga a verificação só depois que o código do aplicativo confere. */
export async function confirmTotp(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    if (user.totpEnabled) redirect(TOTP_PATH);
    if (!user.totpSecret) {
      return { error: "A configuração foi cancelada ou expirou. Toque em “Começar” para gerar um novo QR code." };
    }
    const code = normalizeTotpCode(raw(fd, "code"));
    if (!isTotpCodeFormat(code)) return { error: "Digite os 6 números que aparecem agora no aplicativo." };
    const wrong = await confirmPassword(user, raw(fd, "password"));
    if (wrong) return { error: wrong };
    const bad = await checkTotpAttempt(user, code);
    if (bad) {
      return {
        error: bad.startsWith("Código incorreto")
          ? "O código não confere. Digite o número que aparece agora no aplicativo (ele muda a cada 30 segundos) e confira se a hora do celular está automática."
          : bad,
      };
    }
    // Só liga se o segredo ainda é o mesmo que gerou o QR desta tela. Ligar a
    // verificação também desconecta os outros aparelhos (sessionVersion+1).
    const res = await prisma.user.updateMany({
      where: { id: user.id, totpEnabled: false, totpSecret: user.totpSecret },
      data: { totpEnabled: true, sessionVersion: { increment: 1 }, failedLogins: 0, lockedUntil: null },
    });
    if (res.count === 0) return { error: "A configuração mudou em outra tela. Recarregue a página e tente de novo." };
    await createSession({ id: user.id, sessionVersion: user.sessionVersion + 1 });
    await audit({ user }, "TOTP_ON", "User", user.id, "Verificação em duas etapas ativada");
    revalidateSecurity();
  } catch (e) {
    return actionError(e);
  }
  redirect(`${TOTP_PATH}?ativada=1`);
}

/** Desliga a verificação: exige a senha atual e um código válido do aplicativo. */
export async function disableTotp(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    if (!user.totpEnabled || !user.totpSecret) {
      revalidateSecurity();
      return { ok: "A verificação em duas etapas já está desligada." };
    }
    const code = normalizeTotpCode(raw(fd, "code"));
    if (!isTotpCodeFormat(code)) return { error: "Digite os 6 números que aparecem agora no aplicativo." };
    const wrong = await confirmPassword(user, raw(fd, "password"));
    if (wrong) return { error: wrong };
    const bad = await checkTotpAttempt(user, code);
    if (bad) return { error: bad };
    await prisma.user.update({
      where: { id: user.id },
      data: { totpEnabled: false, totpSecret: null, totpLastStep: null, failedLogins: 0, lockedUntil: null },
    });
    await audit({ user }, "TOTP_OFF", "User", user.id, "Verificação em duas etapas desativada");
    revalidateSecurity();
  } catch (e) {
    return actionError(e);
  }
  redirect(`${TOTP_PATH}?desativada=1`);
}

// ───────────────────────── Aparelhos ─────────────────────────

/** Invalida todas as sessões (sessionVersion+1) e recria só a deste aparelho. */
export async function signOutEverywhere(_fd: FormData): Promise<void> {
  let target = `${ACCESS_PATH}?saiu=1`;
  try {
    const user = await requireUser();
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { sessionVersion: { increment: 1 } },
      select: { id: true, sessionVersion: true },
    });
    await createSession(updated);
    await audit({ user }, "LOGOUT_ALL", "User", user.id, "Saiu de todos os outros aparelhos");
    revalidateSecurity();
  } catch (e) {
    actionError(e);
    target = `${ACCESS_PATH}?erro=1`;
  }
  redirect(target);
}

// ───────────────────────── Privacidade ─────────────────────────

/** Consentimento separado para o resumo com IA (LGPD): liga ou desliga. */
export async function setAiConsent(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    const value = fd.get("aiConsent");
    if (value !== "on" && value !== "off") return { error: "Escolha se quer ativar ou desativar." };
    const on = value === "on";
    if (user.aiConsent !== on) {
      await prisma.user.update({ where: { id: user.id }, data: { aiConsent: on } });
      await audit({ user }, "CONSENT", "User", user.id, on ? "Resumo com IA: consentimento dado" : "Resumo com IA: consentimento retirado");
    }
    revalidatePath("/", "layout");
    return {
      ok: on
        ? "Resumo com IA ativado. Ele aparece na tela de relatórios quando você pedir."
        : "Resumo com IA desativado. Nada mais é enviado ao provedor de IA.",
    };
  } catch (e) {
    return actionError(e);
  }
}

// ───────────────────────── Conta ─────────────────────────

const nameSchema = z.object({
  name: z
    .string({ required_error: "Escreva seu nome." })
    .trim()
    .min(2, "Escreva seu nome (pelo menos 2 letras).")
    .max(80, "O nome pode ter no máximo 80 caracteres."),
});

export async function updateName(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    const p = parseForm(nameSchema, fd);
    if (!p.ok) return { error: p.error };
    if (p.data.name === user.name) return { ok: "Esse já é o seu nome por aqui." };
    await prisma.user.update({ where: { id: user.id }, data: { name: p.data.name } });
    await audit({ user }, "UPDATE", "User", user.id, "Nome da conta alterado");
    revalidatePath("/", "layout");
    return { ok: "Nome salvo!" };
  } catch (e) {
    return actionError(e);
  }
}

const emailSchema = z.object({
  email: z
    .string({ required_error: "Digite o novo e-mail." })
    .trim()
    .toLowerCase()
    .max(160, "E-mail muito longo.")
    .email("Confira o e-mail: parece que falta alguma parte (ex.: nome@email.com)."),
});

/** Troca o e-mail de acesso: pede a senha e confere se ninguém mais usa o endereço. */
export async function updateEmail(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    const p = parseForm(emailSchema, fd);
    if (!p.ok) return { error: p.error };
    const email = p.data.email;
    if (email === user.email) return { error: "Esse já é o e-mail da sua conta." };
    const wrong = await confirmPassword(user, raw(fd, "password"));
    if (wrong) return { error: wrong };
    const taken = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (taken && taken.id !== user.id) return { error: "Este e-mail já está em uso em outra conta." };
    try {
      await prisma.user.update({ where: { id: user.id }, data: { email, failedLogins: 0, lockedUntil: null } });
    } catch (e) {
      if (isUniqueViolation(e)) return { error: "Este e-mail já está em uso em outra conta." };
      throw e;
    }
    await audit({ user }, "EMAIL", "User", user.id, "E-mail de acesso alterado");
    revalidatePath("/", "layout");
    return { ok: "E-mail alterado! Na próxima vez, entre com o novo e-mail." };
  } catch (e) {
    return actionError(e);
  }
}

export async function setTheme(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    const theme = fd.get("theme");
    if (!isTheme(theme)) return { error: "Escolha um tema." };
    if (user.theme !== theme) {
      await prisma.user.update({ where: { id: user.id }, data: { theme } });
    }
    revalidatePath("/", "layout");
    return { ok: "Tema salvo." };
  } catch (e) {
    return actionError(e);
  }
}

// ───────────────────────── Excluir conta ─────────────────────────

/**
 * Exclui a conta. Famílias em que a pessoa é a ÚNICA responsável principal
 * são apagadas inteiras (cascata: crianças e todos os registros); nas
 * outras, só a participação sai. A lista de famílias a apagar precisa ser
 * a mesma que a pessoa viu na tela (campo oculto), senão nada é feito.
 */
export async function deleteAccount(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    if (!isDeleteConfirmation(raw(fd, "confirmation"))) {
      return { error: "Para confirmar, digite EXCLUIR no campo indicado." };
    }
    const wrong = await confirmPassword(user, raw(fd, "password"));
    if (wrong) return { error: wrong };
    const expected = parseIdList(raw(fd, "familiesToDelete"));

    const result = await prisma.$transaction(
      async (tx) => {
        const memberships = await tx.membership.findMany({
          where: { userId: user.id },
          select: {
            familyId: true,
            role: true,
            family: { select: { name: true, members: { select: { userId: true, role: true } } } },
          },
        });
        const plan = planAccountDeletion(
          user.id,
          memberships.map((m) => ({ familyId: m.familyId, familyName: m.family.name, role: m.role, members: m.family.members }))
        );
        const ids = plan.familiesToDelete.map((f) => f.id);
        if (!sameIdSet(ids, expected)) return { changed: true } as const;
        if (ids.length > 0) {
          await tx.user.updateMany({ where: { activeFamilyId: { in: ids } }, data: { activeFamilyId: null } });
          await tx.family.deleteMany({ where: { id: { in: ids } } });
        }
        // Nas famílias que continuam: os links de relatório que a pessoa criou
        // param de valer e o link do calendário muda (ela pode ter assinado).
        const remaining = memberships.filter((m) => !ids.includes(m.familyId));
        if (remaining.length > 0) {
          const famIds = remaining.map((m) => m.familyId);
          await tx.shareLink.updateMany({
            where: { createdById: user.id, revokedAt: null, child: { familyId: { in: famIds } } },
            data: { revokedAt: new Date() },
          });
          for (const m of remaining) {
            if (m.role !== "VIEWER") {
              await tx.family.update({ where: { id: m.familyId }, data: { calendarToken: randomToken(24) } });
            }
          }
        }
        // Registros de acesso (data, IP) podem ser guardados por até 6 meses
        // (Marco Civil da Internet): ficam sem vínculo com a conta.
        await tx.loginEvent.updateMany({ where: { userId: user.id }, data: { userId: null } });
        await tx.user.delete({ where: { id: user.id } });
        return { changed: false } as const;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10_000, timeout: 60_000 }
    );
    if (result.changed) {
      return {
        error: "As suas famílias mudaram há pouco (alguém entrou, saiu ou mudou de papel). Recarregue a página, confira a lista e tente de novo.",
      };
    }
    try {
      await recordLogin({ email: user.email, success: true, reason: "ACCOUNT_DELETED" });
    } catch {
      console.error("Exclusão de conta: não foi possível registrar o evento de acesso.");
    }
    await destroySession();
  } catch (e) {
    if (isWriteConflict(e)) return { error: "Alguém mudou a família agora mesmo. Recarregue a página e tente de novo." };
    return actionError(e);
  }
  redirect("/login?conta=excluida");
}
