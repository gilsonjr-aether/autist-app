import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Verificação simples de saúde do deploy (sem dados sensíveis). */
export async function GET() {
  const env = {
    database: Boolean(process.env.DATABASE_URL),
    authSecret: Boolean(process.env.AUTH_SECRET),
    encryptionKey: /^[0-9a-fA-F]{64}$/.test(process.env.DATA_ENCRYPTION_KEY ?? ""),
    ai: Boolean(process.env.ANTHROPIC_API_KEY),
  };
  let db = false;
  if (env.database) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      db = true;
    } catch {
      db = false;
    }
  }
  return Response.json({ ok: env.database && env.authSecret && env.encryptionKey && db, env, db });
}
