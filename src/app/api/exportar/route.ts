import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { EXPORTS_PER_HOUR, canExportFamily, exportFilename, forbiddenExportKeys } from "@/lib/account";
import { buildAccountExport } from "@/lib/account-export";

/*
 * GET /api/exportar — "Baixar meus dados" (JSON). O middleware já exige o
 * cookie de sessão; aqui a sessão é conferida de verdade (usuário existe,
 * sessionVersion bate). Sem sessão válida: 401. Nada fica em cache.
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const BASE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};

function message(status: number, text: string): Response {
  return new Response(text, { status, headers: { ...BASE_HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
}

export async function GET(): Promise<Response> {
  const user = await getCurrentUser().catch(() => null);
  if (!user) return message(401, "Sua sessão terminou. Entre de novo no Caminho Azul para baixar seus dados.");

  try {
    const recent = await prisma.auditLog.count({
      where: { userId: user.id, action: "EXPORT", entity: "User", createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
    });
    if (recent >= EXPORTS_PER_HOUR) {
      return message(429, "Você já baixou seus dados várias vezes na última hora. Espere um pouco e tente de novo.");
    }

    const now = new Date();
    const data = await buildAccountExport(user, now);
    const leaked = forbiddenExportKeys(data);
    if (leaked.length > 0) {
      // Nunca deveria acontecer: só registra ONDE, sem conteúdo.
      console.error(`Exportação bloqueada: campo proibido em ${leaked.join(", ")}`);
      return message(500, "Não foi possível preparar o arquivo agora. Tente de novo em instantes.");
    }

    await audit({ user }, "EXPORT", "User", user.id, "Cópia dos dados baixada");
    // A família vê na atividade que alguém baixou uma cópia dos dados dela.
    const memberships = await prisma.membership.findMany({ where: { userId: user.id }, select: { familyId: true, role: true } });
    for (const m of memberships) {
      if (canExportFamily(m.role)) {
        await audit({ user, family: { id: m.familyId } }, "EXPORT", "Family", m.familyId, "Cópia dos dados da família baixada");
      }
    }

    return new Response(JSON.stringify(data, null, 2), {
      status: 200,
      headers: {
        ...BASE_HEADERS,
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${exportFilename(now)}"`,
      },
    });
  } catch (e) {
    // Só o tipo/código do erro: a mensagem pode carregar dados da consulta.
    const code = e && typeof e === "object" && "code" in e ? String((e as { code?: unknown }).code) : "";
    console.error(`Exportação de dados falhou (${e instanceof Error ? e.name : "erro"}${code ? ` ${code}` : ""}).`);
    return message(500, "Não foi possível preparar o arquivo agora. Tente de novo em instantes.");
  }
}
