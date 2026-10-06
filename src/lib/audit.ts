import "server-only";
import { prisma } from "./db";

/**
 * Registro de quem fez o quê na família (vários cuidadores mexem nos mesmos
 * dados). Nunca grave conteúdo sensível em `summary` — só descrições curtas
 * como "Registro de crise" ou "Convite para avó".
 */
export async function audit(
  ctx: { user: { id: string }; family?: { id: string } | null },
  action: string,
  entity: string,
  entityId?: string | null,
  summary?: string
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: ctx.user.id,
        familyId: ctx.family?.id ?? null,
        action,
        entity,
        entityId: entityId ?? null,
        summary: summary?.slice(0, 200) ?? null,
      },
    });
  } catch (e) {
    console.error("audit falhou", e);
  }
}
