import "server-only";
import { headers } from "next/headers";
import { prisma } from "./db";
import { decrypt } from "./crypto";
import { verifyPassword } from "./auth";
import { matchTotpStep } from "./totp";

/*
 * Proteções de login: limite de tentativas por e-mail e por IP, bloqueio
 * temporário da conta e histórico de acessos (visível em Segurança).
 */

export const LOCK_AFTER_FAILURES = 5;
export const LOCK_MINUTES = 15;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS_PER_IP = 30;

export async function requestInfo(): Promise<{ ip: string | null; userAgent: string | null }> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  const ip = (fwd ? fwd.split(",")[0] : h.get("x-real-ip"))?.trim() || null;
  return { ip, userAgent: h.get("user-agent")?.slice(0, 300) ?? null };
}

export async function recordLogin(data: {
  email: string;
  userId?: string | null;
  success: boolean;
  reason: string;
}): Promise<void> {
  const { ip, userAgent } = await requestInfo();
  await prisma.loginEvent.create({
    data: { email: data.email.toLowerCase(), userId: data.userId ?? null, success: data.success, reason: data.reason, ip, userAgent },
  });
  // Retenção: registros de acesso ficam no máximo 6 meses (Marco Civil). A
  // limpeza roda de vez em quando para não pesar em cada login.
  if (Math.random() < 0.05) {
    await prisma.loginEvent
      .deleteMany({ where: { createdAt: { lt: new Date(Date.now() - LOGIN_RETENTION_DAYS * 24 * 60 * 60 * 1000) } } })
      .catch(() => undefined);
  }
}

export const LOGIN_RETENTION_DAYS = 183;

/** True quando o IP ou o e-mail passaram do limite de falhas recentes. */
export async function isRateLimited(email: string): Promise<boolean> {
  const { ip } = await requestInfo();
  const since = new Date(Date.now() - WINDOW_MS);
  const [byEmail, byIp] = await Promise.all([
    prisma.loginEvent.count({ where: { email: email.toLowerCase(), success: false, createdAt: { gte: since } } }),
    ip ? prisma.loginEvent.count({ where: { ip, success: false, createdAt: { gte: since } } }) : Promise.resolve(0),
  ]);
  return byEmail >= LOCK_AFTER_FAILURES * 2 || byIp >= MAX_FAILS_PER_IP;
}

/** Conta uma falha de senha; na quinta seguida bloqueia por 15 minutos. */
export async function registerFailure(userId: string): Promise<void> {
  const user = await prisma.user.update({
    where: { id: userId },
    data: { failedLogins: { increment: 1 } },
    select: { failedLogins: true },
  });
  if (user.failedLogins >= LOCK_AFTER_FAILURES) {
    await prisma.user.update({
      where: { id: userId },
      data: { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60 * 1000) },
    });
  }
}

export async function clearFailures(userId: string): Promise<void> {
  await prisma.user.update({ where: { id: userId }, data: { failedLogins: 0, lockedUntil: null } });
}

/** Código de recuperação legível: XXXX-XXXX-XXXX (sem 0/O/1/I para não confundir). */
export function generateRecoveryCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

export function normalizeRecoveryCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/(.{4})(.{4})(.{4})/, "$1-$2-$3");
}

// ───────────── Tentativas atômicas (senha e código de verificação) ─────────────

/**
 * Reserva uma tentativa ANTES de conferir senha/código, de forma atômica:
 * rajadas de pedidos em paralelo não conseguem passar do limite, porque cada
 * uma incrementa o contador no banco antes de ser testada. Devolve false se a
 * conta está bloqueada (e aplica o bloqueio quando o limite foi atingido).
 * Quem chama deve chamar clearFailures() SÓ quando a ação inteira der certo.
 */
export async function reserveAttempt(userId: string): Promise<boolean> {
  const now = new Date();
  const notLocked = { OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }] };
  const r = await prisma.user.updateMany({
    where: { id: userId, failedLogins: { lt: LOCK_AFTER_FAILURES }, ...notLocked },
    data: { failedLogins: { increment: 1 } },
  });
  if (r.count > 0) return true;
  await prisma.user.updateMany({
    where: { id: userId, failedLogins: { gte: LOCK_AFTER_FAILURES }, ...notLocked },
    data: { failedLogins: 0, lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60 * 1000) },
  });
  return false;
}

/** Após uma tentativa errada: se chegou ao limite, bloqueia já. */
export async function lockIfExceeded(userId: string): Promise<void> {
  await prisma.user.updateMany({
    where: { id: userId, failedLogins: { gte: LOCK_AFTER_FAILURES } },
    data: { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60 * 1000) },
  });
}

export const LOCKED_MESSAGE =
  "Por segurança, a conta ficou bloqueada por alguns minutos depois de várias tentativas erradas. Tente de novo mais tarde.";

/**
 * Confere a senha atual com limite atômico de tentativas.
 * Devolve null se a senha confere, ou a mensagem de erro.
 */
export async function checkPasswordAttempt(user: { id: string; passwordHash: string }, password: string): Promise<string | null> {
  if (!password) return "Digite sua senha atual.";
  if (!(await reserveAttempt(user.id))) return LOCKED_MESSAGE;
  if (!(await verifyPassword(password, user.passwordHash))) {
    await lockIfExceeded(user.id);
    return "Senha atual incorreta.";
  }
  return null;
}

/**
 * Confere um código TOTP com limite atômico de tentativas e impede reuso:
 * o mesmo código (mesma janela de 30 s) só vale uma vez.
 */
export async function checkTotpAttempt(
  user: { id: string; totpSecret: string | null },
  code: string
): Promise<string | null> {
  if (!user.totpSecret) return "A verificação em duas etapas não está configurada.";
  if (!(await reserveAttempt(user.id))) return LOCKED_MESSAGE;
  const step = matchTotpStep(decrypt(user.totpSecret), code);
  if (step === null) {
    await lockIfExceeded(user.id);
    return "Código incorreto. Confira no aplicativo autenticador e tente de novo.";
  }
  const used = await prisma.user.updateMany({
    where: { id: user.id, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
    data: { totpLastStep: step },
  });
  if (used.count === 0) return "Esse código já foi usado. Espere o próximo aparecer no aplicativo.";
  return null;
}
