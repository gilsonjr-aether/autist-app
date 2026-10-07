import { beforeEach, describe, expect, it, vi } from "vitest";
import { decrypt } from "./crypto";

/*
 * Server actions da Criança com banco, cookies e acesso simulados:
 * papéis (EDITOR para ficha, OWNER para arquivar), criptografia da ficha e
 * cookie da criança ativa.
 */

const m = vi.hoisted(() => {
  class AccessError extends Error {}
  const ctx = {
    user: { id: "u1" },
    family: { id: "fam1", name: "Família", calendarToken: "x" },
    role: "OWNER",
    canEdit: true,
    isOwner: true,
    families: [],
  };
  const jar = new Map<string, string>();
  return {
    AccessError,
    ctx,
    jar,
    child: { id: "child1", familyId: "fam1", archivedAt: null as Date | null },
    requireFamily: vi.fn(async (_min?: string) => ctx),
    requireChild: vi.fn(async (childId: string, min?: string) => {
      if (childId !== "child1") throw new AccessError("Criança não encontrada nesta família.");
      if (min === "OWNER" && ctx.role !== "OWNER") throw new AccessError("Você não tem permissão para fazer isso.");
      return { ctx, child: m.child };
    }),
    prisma: {
      child: { update: vi.fn(), create: vi.fn(), count: vi.fn() },
    },
    audit: vi.fn(),
    revalidatePath: vi.fn(),
    cookies: vi.fn(async () => ({
      get: (k: string) => (jar.has(k) ? { name: k, value: jar.get(k)! } : undefined),
      set: (k: string, v: string) => void jar.set(k, v),
      delete: (k: string) => void jar.delete(k),
    })),
    redirect: vi.fn((url: string) => {
      const e = new Error("NEXT_REDIRECT") as Error & { digest: string };
      e.digest = `NEXT_REDIRECT;replace;${url};307;`;
      throw e;
    }),
  };
});

vi.mock("@/lib/access", () => ({
  ACTIVE_CHILD_COOKIE: "ca_child",
  AccessError: m.AccessError,
  requireFamily: m.requireFamily,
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
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
vi.mock("next/headers", () => ({ cookies: m.cookies }));

import { archiveChild, createChild, restoreChild, updateChild } from "@/actions/crianca";

function form(values: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

async function redirectOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    return String((e as { digest?: string }).digest).split(";")[2];
  }
  throw new Error("esperava redirect");
}

beforeEach(() => {
  vi.clearAllMocks();
  m.jar.clear();
  m.ctx.role = "OWNER";
  m.child.archivedAt = null;
});

describe("updateChild", () => {
  it("exige EDITOR, cifra a ficha e limpa campos apagados", async () => {
    const url = await redirectOf(
      updateChild(undefined, form({ childId: "child1", name: "Theo", likes: "trens", allergies: "dipirona", dislikes: "" }))
    );
    expect(url).toBe("/crianca?salvo=1");
    expect(m.requireChild).toHaveBeenCalledWith("child1", "EDITOR");
    const { where, data } = m.prisma.child.update.mock.calls[0][0];
    expect(where).toEqual({ id: "child1" });
    expect(decrypt(data.likes)).toBe("trens");
    expect(decrypt(data.allergies)).toBe("dipirona");
    expect(data.dislikes).toBeNull();
    expect(data.name).toBe("Theo");
    for (const call of m.audit.mock.calls) expect(String(call[4])).not.toMatch(/trens|dipirona|Theo/);
  });

  it("não edita criança arquivada nem de outra família", async () => {
    m.child.archivedAt = new Date();
    expect(await updateChild(undefined, form({ childId: "child1", name: "Theo" }))).toEqual({
      error: "Esta criança está arquivada. Restaure antes de editar.",
    });
    expect(await updateChild(undefined, form({ childId: "child2", name: "Theo" }))).toEqual({
      error: "Criança não encontrada nesta família.",
    });
    expect(m.prisma.child.update).not.toHaveBeenCalled();
  });

  it("valida datas", async () => {
    const r = await updateChild(undefined, form({ childId: "child1", name: "Theo", birthDate: "2999-01-01" }));
    expect(r).toEqual({ error: "A data de nascimento não pode ser no futuro." });
  });
});

describe("createChild", () => {
  it("cria na família ativa e deixa a criança selecionada", async () => {
    m.prisma.child.count.mockResolvedValue(1);
    m.prisma.child.create.mockResolvedValue({ id: "child9" });
    const url = await redirectOf(createChild(undefined, form({ name: "Lia", emoji: "🦄", color: "#7a5ab8", calming: "música" })));
    expect(url).toBe("/crianca?nova=1");
    expect(m.requireFamily).toHaveBeenCalledWith("EDITOR");
    const data = m.prisma.child.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ familyId: "fam1", name: "Lia", emoji: "🦄", color: "#7a5ab8" });
    expect(decrypt(data.calming)).toBe("música");
    expect(m.jar.get("ca_child")).toBe("child9");
  });
});

describe("archiveChild / restoreChild", () => {
  it("só a responsável principal arquiva", async () => {
    m.ctx.role = "EDITOR";
    const r = await archiveChild(undefined, form({ childId: "child1" }));
    expect(r).toEqual({ error: "Você não tem permissão para fazer isso." });
    expect(m.prisma.child.update).not.toHaveBeenCalled();
  });

  it("arquiva, limpa o cookie se era a ativa e manda cadastrar se não sobrou nenhuma", async () => {
    m.jar.set("ca_child", "child1");
    m.prisma.child.count.mockResolvedValue(0);
    const url = await redirectOf(archiveChild(undefined, form({ childId: "child1" })));
    expect(url).toBe("/crianca/nova?arquivada=1");
    expect(m.prisma.child.update.mock.calls[0][0].data.archivedAt).toBeInstanceOf(Date);
    expect(m.jar.has("ca_child")).toBe(false);
  });

  it("mantém o cookie de outra criança e volta para a ficha", async () => {
    m.jar.set("ca_child", "child7");
    m.prisma.child.count.mockResolvedValue(2);
    const url = await redirectOf(archiveChild(undefined, form({ childId: "child1" })));
    expect(url).toBe("/crianca?arquivada=1");
    expect(m.jar.get("ca_child")).toBe("child7");
  });

  it("restaurar volta a criança e seleciona", async () => {
    m.child.archivedAt = new Date();
    m.prisma.child.count.mockResolvedValue(1);
    const url = await redirectOf(restoreChild(undefined, form({ childId: "child1" })));
    expect(url).toBe("/crianca?restaurada=1");
    expect(m.prisma.child.update.mock.calls[0][0].data).toEqual({ archivedAt: null });
    expect(m.jar.get("ca_child")).toBe("child1");
  });
});
