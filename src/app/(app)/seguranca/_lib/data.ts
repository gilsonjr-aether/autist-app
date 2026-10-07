import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { DAY_MS } from "@/lib/dates";
import { FAILURE_WINDOW_DAYS, failureAlert } from "@/lib/account";

/*
 * Consultas da área de Segurança. Tudo é da PRÓPRIA conta (userId da
 * sessão); nenhum dado de família passa por aqui.
 */

type AccountRef = { id: string; email: string };

/**
 * Acessos desta conta e também os bloqueios por "muitas tentativas" com o
 * e-mail dela (esses são gravados sem userId, antes de saber quem é).
 */
export function accessWhere(user: AccountRef): Prisma.LoginEventWhereInput {
  return { OR: [{ userId: user.id }, { userId: null, email: user.email.toLowerCase(), reason: "RATE_LIMIT" }] };
}

export async function loadFailureAlert(user: AccountRef, now: Date = new Date()) {
  const since = new Date(now.getTime() - FAILURE_WINDOW_DAYS * DAY_MS);
  const fails = await prisma.loginEvent.findMany({
    where: { AND: [accessWhere(user), { success: false, createdAt: { gte: since } }] },
    select: { success: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  return failureAlert(fails, now);
}

/** Entrada mais recente que deu certo (data e user-agent). */
export function loadLastAccess(userId: string) {
  return prisma.loginEvent.findFirst({
    where: { userId, success: true },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true, userAgent: true },
  });
}

/** Última troca de senha (pela tela ou com o código de recuperação). */
export async function loadLastPasswordChange(userId: string): Promise<Date | null> {
  const row = await prisma.auditLog.findFirst({
    where: { userId, familyId: null, entity: "User", action: { in: ["PASSWORD", "RECOVERY"] } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  return row?.createdAt ?? null;
}

/** Famílias da pessoa com papel e pessoas, para o aviso de exclusão da conta. */
export function loadMembershipsForDeletion(userId: string) {
  return prisma.membership.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: {
      familyId: true,
      role: true,
      family: {
        select: {
          name: true,
          members: { select: { userId: true, role: true } },
          children: { select: { name: true }, orderBy: { createdAt: "asc" } },
        },
      },
    },
  });
}
