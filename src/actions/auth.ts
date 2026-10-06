"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import {
  clearTwoFactor,
  createSession,
  destroySession,
  hashPassword,
  passwordProblem,
  pendingTwoFactorUserId,
  requireUser,
  startTwoFactor,
  verifyPassword,
} from "@/lib/auth";
import {
  clearFailures,
  generateRecoveryCode,
  isRateLimited,
  normalizeRecoveryCode,
  recordLogin,
  registerFailure,
} from "@/lib/security";
import { decrypt } from "@/lib/crypto";
import { verifyTotp } from "@/lib/totp";
import { audit } from "@/lib/audit";
import type { ActionState } from "@/lib/access";

/** Só aceita caminhos internos (evita redirecionar para outro site). */
function safeNext(raw: FormDataEntryValue | null): string {
  const v = typeof raw === "string" ? raw : "";
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/";
}

const GENERIC_LOGIN_ERROR = "E-mail ou senha incorretos.";

// ───────────────────────────── Cadastro ─────────────────────────────

const registerSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome").max(80),
  email: z.string().trim().toLowerCase().email("E-mail inválido").max(160),
  password: z.string().max(128),
  consent: z.literal("on", { errorMap: () => ({ message: "Para continuar, aceite os termos e a política de privacidade." }) }),
});

export async function registerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    consent: formData.get("consent") ?? undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, password } = parsed.data;
  const problem = passwordProblem(password);
  if (problem) return { error: problem };

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return { error: "Este e-mail já tem cadastro. Tente entrar." };

  const user = await prisma.user.create({
    data: { name, email, passwordHash: await hashPassword(password), consentAt: new Date() },
  });
  await recordLogin({ email, userId: user.id, success: true, reason: "REGISTER" });
  try {
    await createSession(user);
  } catch {
    return { error: "Conta criada, mas o servidor está sem AUTH_SECRET. Configure e tente entrar." };
  }
  const next = safeNext(formData.get("next"));
  redirect(next.startsWith("/convite/") ? next : "/boas-vindas");
}

// ───────────────────────────── Login ─────────────────────────────

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
  password: z.string().min(1, "Informe a senha").max(128),
});

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, password } = parsed.data;

  if (await isRateLimited(email)) {
    await recordLogin({ email, success: false, reason: "RATE_LIMIT" });
    return { error: "Muitas tentativas. Aguarde 15 minutos e tente de novo." };
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    // compara com um hash qualquer para o tempo de resposta não revelar se o e-mail existe
    await verifyPassword(password, "$2b$12$xtmI4WifUKiAkKZPISg2leNlDiMtYeW0JYNirCVllcZrpwxmkToEG");
    await recordLogin({ email, success: false, reason: "NO_USER" });
    return { error: GENERIC_LOGIN_ERROR };
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await recordLogin({ email, userId: user.id, success: false, reason: "LOCKED" });
    return { error: "Por segurança, a conta está bloqueada por alguns minutos após várias tentativas. Tente mais tarde ou use o código de recuperação." };
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    await registerFailure(user.id);
    await recordLogin({ email, userId: user.id, success: false, reason: "BAD_PASSWORD" });
    return { error: GENERIC_LOGIN_ERROR };
  }

  await clearFailures(user.id);
  const next = safeNext(formData.get("next"));
  if (user.totpEnabled && user.totpSecret) {
    await startTwoFactor(user.id);
    await recordLogin({ email, userId: user.id, success: true, reason: "PASSWORD_OK" });
    redirect(`/login/verificar?next=${encodeURIComponent(next)}`);
  }
  try {
    await createSession(user);
  } catch {
    return { error: "O servidor está sem AUTH_SECRET configurado." };
  }
  await recordLogin({ email, userId: user.id, success: true, reason: "PASSWORD_OK" });
  redirect(next);
}

// ───────────────────────────── 2FA ─────────────────────────────

export async function verifyTwoFactorAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await pendingTwoFactorUserId();
  if (!userId) return { error: "O tempo para digitar o código acabou. Entre de novo com e-mail e senha." };
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.totpEnabled || !user.totpSecret) {
    await clearTwoFactor();
    return { error: "Não foi possível confirmar. Entre de novo." };
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    return { error: "Muitas tentativas. Aguarde alguns minutos." };
  }
  const code = String(formData.get("code") ?? "");
  if (!verifyTotp(decrypt(user.totpSecret), code)) {
    await registerFailure(user.id);
    await recordLogin({ email: user.email, userId: user.id, success: false, reason: "TOTP_FAIL" });
    return { error: "Código incorreto. Confira no aplicativo autenticador e tente de novo." };
  }
  await clearFailures(user.id);
  await createSession(user);
  await recordLogin({ email: user.email, userId: user.id, success: true, reason: "TOTP_OK" });
  redirect(safeNext(formData.get("next")));
}

// ───────────────────────────── Recuperação ─────────────────────────────

const recoverSchema = z.object({
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
  code: z.string().trim().min(12, "Código incompleto").max(20),
  password: z.string().max(128),
});

export async function recoverAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = recoverSchema.safeParse({
    email: formData.get("email"),
    code: formData.get("code"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, code, password } = parsed.data;
  const problem = passwordProblem(password);
  if (problem) return { error: problem };

  if (await isRateLimited(email)) return { error: "Muitas tentativas. Aguarde 15 minutos." };
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = user?.recoveryCodeHash ? await verifyPassword(normalizeRecoveryCode(code), user.recoveryCodeHash) : false;
  if (!user || !ok) {
    await recordLogin({ email, userId: user?.id, success: false, reason: "RECOVERY_FAIL" });
    return { error: "E-mail ou código de recuperação incorretos." };
  }
  // Código é de uso único. Nova senha derruba todas as sessões e desliga o 2FA
  // (quem usa o código normalmente perdeu o celular).
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(password),
      recoveryCodeHash: null,
      totpEnabled: false,
      totpSecret: null,
      failedLogins: 0,
      lockedUntil: null,
      sessionVersion: { increment: 1 },
    },
  });
  await recordLogin({ email, userId: user.id, success: true, reason: "RECOVERY_OK" });
  await audit({ user: updated }, "RECOVERY", "User", user.id, "Senha redefinida com código de recuperação");
  await createSession(updated);
  redirect("/seguranca?recuperado=1");
}

/** Gera (ou troca) o código de recuperação e devolve para mostrar UMA vez. */
export async function generateRecoveryCodeAction(_prev: ActionState): Promise<ActionState> {
  const user = await requireUser();
  const code = generateRecoveryCode();
  await prisma.user.update({ where: { id: user.id }, data: { recoveryCodeHash: await hashPassword(code) } });
  await audit({ user }, "UPDATE", "User", user.id, "Novo código de recuperação");
  return { ok: code };
}

// ───────────────────────────── Sair ─────────────────────────────

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
