import { beforeEach, describe, expect, it, vi } from "vitest";
import { decrypt } from "./crypto";
import { parseLocalDate, todayKey } from "./dates";

/*
 * Server actions de Cuidar de mim: o check-in é PESSOAL (sempre pelo
 * usuário logado), a anotação é cifrada, refazer no mesmo dia atualiza e a
 * auditoria nunca vai para a família.
 */

const m = vi.hoisted(() => {
  class AccessError extends Error {}
  const ctx = {
    user: { id: "ana", name: "Ana" },
    family: { id: "fam1", name: "Família", calendarToken: "x" },
    role: "VIEWER",
    canEdit: false,
    isOwner: false,
    families: [],
  };
  return {
    AccessError,
    ctx,
    prisma: { selfCareCheckin: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), deleteMany: vi.fn() } },
    requireFamily: vi.fn(async (_min?: string) => ctx),
    audit: vi.fn(),
    revalidatePath: vi.fn(),
    redirect: vi.fn((url: string) => {
      const e = new Error("NEXT_REDIRECT") as Error & { digest: string };
      e.digest = `NEXT_REDIRECT;replace;${url};307;`;
      throw e;
    }),
  };
});

vi.mock("@/lib/access", () => ({
  AccessError: m.AccessError,
  requireFamily: m.requireFamily,
  actionError: (e: unknown) => {
    if (e instanceof m.AccessError) return { error: e.message };
    if (e && typeof e === "object" && "digest" in e) throw e;
    return { error: "Não foi possível salvar agora. Tente de novo em instantes." };
  },
}));
vi.mock("@/lib/db", () => ({ prisma: m.prisma }));
vi.mock("@/lib/audit", () => ({ audit: m.audit }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));

import { deleteMyCheckins, saveCheckin } from "@/actions/cuidar";

function form(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.append(k, v);
  return fd;
}

async function redirectOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    const d = (e as { digest?: string }).digest ?? "";
    if (d.startsWith("NEXT_REDIRECT")) return d.split(";")[2];
    throw e;
  }
  throw new Error("esperava redirect");
}

beforeEach(() => {
  vi.clearAllMocks();
  m.prisma.selfCareCheckin.create.mockResolvedValue({ id: "c1" });
});

describe("check-in", () => {
  it("cria o de hoje para a própria pessoa, com anotação cifrada (até quem só visualiza)", async () => {
    m.prisma.selfCareCheckin.findFirst.mockResolvedValue(null);
    const url = await redirectOf(
      saveCheckin(undefined, form({ energy: "2", stress: "5", sleep: "1", support: "3", note: "Dia muito pesado" }))
    );
    expect(url).toBe("/cuidar?salvo=1");
    const where = m.prisma.selfCareCheckin.findFirst.mock.calls[0][0].where;
    expect(where.userId).toBe("ana");
    expect(where.createdAt.gte.toISOString()).toBe(parseLocalDate(todayKey()).toISOString());
    const data = m.prisma.selfCareCheckin.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ userId: "ana", energy: 2, stress: 5, sleep: 1, support: 3 });
    expect(data.note).not.toContain("pesado");
    expect(decrypt(data.note)).toBe("Dia muito pesado");
    // auditoria pessoal: sem família, sem conteúdo
    expect(m.audit).toHaveBeenCalledWith({ user: m.ctx.user }, "CREATE", "SelfCareCheckin", "c1", "Check-in pessoal");
    expect(m.audit.mock.calls[0][0]).not.toHaveProperty("family");
  });

  it("refazer no mesmo dia atualiza, sem criar outro", async () => {
    m.prisma.selfCareCheckin.findFirst.mockResolvedValue({ id: "c-hoje" });
    await redirectOf(saveCheckin(undefined, form({ energy: "4", stress: "2", sleep: "4" })));
    expect(m.prisma.selfCareCheckin.create).not.toHaveBeenCalled();
    expect(m.prisma.selfCareCheckin.update).toHaveBeenCalledWith({
      where: { id: "c-hoje" },
      data: { energy: 4, stress: 2, sleep: 4, support: null, note: null },
    });
  });

  it("perguntas obrigatórias e valores fora da escala", async () => {
    expect((await saveCheckin(undefined, form({ stress: "3", sleep: "3" })))?.error).toBe("Escolha como está sua energia");
    expect((await saveCheckin(undefined, form({ energy: "6", stress: "3", sleep: "3" })))?.error).toBe(
      "Escolha como está sua energia"
    );
    expect((await saveCheckin(undefined, form({ energy: "3", stress: "3", sleep: "3", support: "9" })))?.error).toBe(
      "Opção inválida"
    );
    expect(
      (await saveCheckin(undefined, form({ energy: "3", stress: "3", sleep: "3", note: "x".repeat(1001) })))?.error
    ).toContain("Máximo");
    expect(m.prisma.selfCareCheckin.create).not.toHaveBeenCalled();
  });
});

describe("apagar histórico", () => {
  it("apaga só os check-ins da própria pessoa", async () => {
    m.prisma.selfCareCheckin.deleteMany.mockResolvedValue({ count: 12 });
    expect(await redirectOf(deleteMyCheckins(undefined, new FormData()))).toBe("/cuidar?apagado=1");
    expect(m.prisma.selfCareCheckin.deleteMany).toHaveBeenCalledWith({ where: { userId: "ana" } });
    expect(m.audit.mock.calls[0][0]).toEqual({ user: m.ctx.user });
  });
});
