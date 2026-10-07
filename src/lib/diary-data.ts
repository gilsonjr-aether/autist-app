import "server-only";
import type { LogEntry, Prisma } from "@prisma/client";
import { prisma } from "./db";
import { decryptOpt } from "./crypto";
import { firstName } from "./diary";
import type { FamilyContext } from "./access";

/*
 * Leituras do diário que dependem de banco/criptografia. Quem chama já
 * passou por requireFamily/requireActiveChild; aqui tudo continua filtrado
 * pela família.
 */

/** Registro com os campos cifrados já decifrados. */
export type DecryptedLog = LogEntry;

export function decryptLog(log: LogEntry): DecryptedLog {
  return {
    ...log,
    antecedent: decryptOpt(log.antecedent),
    behavior: decryptOpt(log.behavior),
    consequence: decryptOpt(log.consequence),
    note: decryptOpt(log.note),
  };
}

/**
 * Nomes curtos de quem registrou ("você", "Ana"). Só pessoas que ainda
 * participam da família ativa; quem saiu fica sem nome.
 */
export async function authorLabels(ctx: FamilyContext, authorIds: (string | null)[]): Promise<Map<string, string>> {
  const ids = [...new Set(authorIds.filter((x): x is string => Boolean(x)))];
  const out = new Map<string, string>();
  if (ids.length === 0) return out;
  const users = await prisma.user.findMany({
    where: { id: { in: ids }, memberships: { some: { familyId: ctx.family.id } } },
    select: { id: true, name: true },
  });
  for (const u of users) out.set(u.id, u.id === ctx.user.id ? "você" : firstName(u.name));
  return out;
}

/** "por Ana" / "por você" / "" */
export function byLine(labels: Map<string, string>, authorId: string | null): string {
  const n = authorId ? labels.get(authorId) : undefined;
  return n ? `por ${n}` : "";
}

type Tx = Prisma.TransactionClient;

/**
 * Marco criado a partir de um registro de conquista, pelo id do registro
 * (Milestone.logId). Nunca pelo horário: dois registros no mesmo minuto
 * pegariam o marco um do outro.
 */
export function findLinkedMilestone(childId: string, logId: string, db: Tx | typeof prisma = prisma) {
  return db.milestone.findFirst({ where: { childId, logId } });
}
