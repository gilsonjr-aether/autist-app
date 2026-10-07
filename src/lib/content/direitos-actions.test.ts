import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Server action do acompanhamento de direitos com banco e acesso simulados:
 * escopo pela família (requireChild), papel EDITOR, anotações cifradas,
 * auditoria sem conteúdo e limpeza do "Não iniciado" vazio.
 */

const m = vi.hoisted(() => {
  class AccessError extends Error {}
  const ctx = {
    user: { id: "u1", name: "Ana" },
    family: { id: "fam1", name: "Família", calendarToken: "x" },
    role: "EDITOR",
    canEdit: true,
    isOwner: false,
    families: [],
  };
  const child = { id: "child1", familyId: "fam1", name: "Leonardo Souza", nickname: null as string | null, archivedAt: null as Date | null };
  return {
    AccessError,
    ctx,
    child,
    requireChild: vi.fn(async (childId: string, min?: string) => {
      if (min === "EDITOR" && !ctx.canEdit) throw new AccessError("Você não tem permissão para fazer isso.");
      if (childId !== "child1") throw new AccessError("Criança não encontrada nesta família.");
      return { ctx, child };
    }),
    prisma: {
      rightProgress: {
        upsert: vi.fn(async () => ({ id: "rp1" })),
        deleteMany: vi.fn(async () => ({ count: 1 })),
      },
    },
    audit: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock("@/lib/access", () => ({
  AccessError: m.AccessError,
  requireChild: m.requireChild,
  actionError: (e: unknown) => {
    if (e instanceof m.AccessError) return { error: e.message };
    if (e && typeof e === "object" && "digest" in e) throw e;
    return { error: "Não foi possível salvar agora. Tente de novo em instantes." };
  },
}));
vi.mock("@/lib/db", () => ({ prisma: m.prisma }));
vi.mock("@/lib/audit", () => ({ audit: m.audit }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidatePath }));

import { saveRightProgress } from "@/actions/direitos";
import { decrypt } from "@/lib/crypto";

function fd(entries: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.append(k, v);
  return f;
}

beforeEach(() => {
  vi.clearAllMocks();
  m.ctx.canEdit = true;
  m.child.archivedAt = null;
});

describe("saveRightProgress", () => {
  it("grava com upsert pela criança + direito, cifrando as anotações", async () => {
    const r = await saveRightProgress(
      undefined,
      fd({ childId: "child1", rightKey: "bpc-loas", status: "EM_ANDAMENTO", protocol: "987", notes: "Renda da família: R$ 500" })
    );
    expect(r).toEqual({ ok: "Salvo como “Em andamento”." });
    expect(m.requireChild).toHaveBeenCalledWith("child1", "EDITOR");
    const call = (m.prisma.rightProgress.upsert.mock.calls as unknown as [
      { where: unknown; create: Record<string, unknown>; update: Record<string, unknown> },
    ][])[0][0];
    expect(call.where).toEqual({ childId_rightKey: { childId: "child1", rightKey: "bpc-loas" } });
    expect(call.create).toMatchObject({ childId: "child1", rightKey: "bpc-loas", status: "EM_ANDAMENTO", protocol: "987" });
    const stored = call.create.notes as string;
    expect(stored.startsWith("v1:")).toBe(true);
    expect(stored).not.toContain("Renda");
    expect(decrypt(stored)).toBe("Renda da família: R$ 500");
    expect(call.update).toEqual({ status: "EM_ANDAMENTO", protocol: "987", notes: stored });
    expect(m.revalidatePath).toHaveBeenCalledWith("/direitos", "layout");
  });

  it("auditoria não diz qual direito nem o conteúdo", async () => {
    await saveRightProgress(undefined, fd({ childId: "child1", rightKey: "bpc-loas", status: "NEGADO", notes: "segredo" }));
    expect(m.audit).toHaveBeenCalledTimes(1);
    const args = m.audit.mock.calls[0] as unknown[];
    expect(args.slice(1)).toEqual(["UPDATE", "RightProgress", "rp1", "Acompanhamento de direito atualizado"]);
    expect(JSON.stringify(args)).not.toMatch(/bpc|segredo|NEGADO/i);
  });

  it("“Não iniciado” sem anotações apaga o acompanhamento", async () => {
    const r = await saveRightProgress(undefined, fd({ childId: "child1", rightKey: "ciptea", status: "NAO_INICIADO" }));
    expect(r).toEqual({ ok: "Pronto. O acompanhamento de Leonardo voltou para “Não iniciado”." });
    expect(m.prisma.rightProgress.deleteMany).toHaveBeenCalledWith({ where: { childId: "child1", rightKey: "ciptea" } });
    expect(m.prisma.rightProgress.upsert).not.toHaveBeenCalled();
    expect(m.audit).toHaveBeenCalledWith(m.ctx, "DELETE", "RightProgress", null, "Acompanhamento de direito reiniciado");
  });

  it("“Não iniciado” com protocolo continua guardado", async () => {
    await saveRightProgress(undefined, fd({ childId: "child1", rightKey: "ciptea", status: "NAO_INICIADO", protocol: "55" }));
    expect(m.prisma.rightProgress.upsert).toHaveBeenCalledTimes(1);
    expect(m.prisma.rightProgress.deleteMany).not.toHaveBeenCalled();
  });

  it("quem só visualiza não pode salvar", async () => {
    m.ctx.canEdit = false;
    const r = await saveRightProgress(undefined, fd({ childId: "child1", rightKey: "ciptea", status: "CONCLUIDO" }));
    expect(r).toEqual({ error: "Você não tem permissão para fazer isso." });
    expect(m.prisma.rightProgress.upsert).not.toHaveBeenCalled();
  });

  it("criança de outra família é recusada", async () => {
    const r = await saveRightProgress(undefined, fd({ childId: "outra", rightKey: "ciptea", status: "CONCLUIDO" }));
    expect(r).toEqual({ error: "Criança não encontrada nesta família." });
    expect(m.prisma.rightProgress.upsert).not.toHaveBeenCalled();
  });

  it("criança arquivada não recebe registro", async () => {
    m.child.archivedAt = new Date();
    const r = await saveRightProgress(undefined, fd({ childId: "child1", rightKey: "ciptea", status: "CONCLUIDO" }));
    expect(r?.error).toContain("arquivada");
    expect(m.prisma.rightProgress.upsert).not.toHaveBeenCalled();
  });

  it("valida antes de consultar o banco", async () => {
    const r = await saveRightProgress(undefined, fd({ childId: "child1", rightKey: "inventado", status: "CONCLUIDO" }));
    expect(r).toEqual({ error: "Direito não encontrado." });
    expect(m.requireChild).not.toHaveBeenCalled();
  });

  it("erro inesperado vira mensagem amigável", async () => {
    m.prisma.rightProgress.upsert.mockRejectedValueOnce(new Error("db caiu"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await saveRightProgress(undefined, fd({ childId: "child1", rightKey: "ciptea", status: "CONCLUIDO" }));
    expect(r).toEqual({ error: "Não foi possível salvar agora. Tente de novo em instantes." });
    spy.mockRestore();
  });
});
