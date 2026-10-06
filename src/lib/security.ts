import "server-only";
import { headers } from "next/headers";
import { prisma } from "./db";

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
}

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
