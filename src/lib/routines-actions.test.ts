import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Server actions das rotinas com banco e acesso simulados: escopo por
 * família, papel EDITOR, auditoria sem conteúdo e gravação de conclusões.
 */

const m = vi.hoisted(() => {
  class AccessError extends Error {}
  const ctx = {
    user: { id: "u1" },
    family: { id: "fam1", name: "Família", calendarToken: "x" },
    role: "EDITOR",
    canEdit: true,
    isOwner: false,
    families: [],
  };
  return {
    AccessError,
    ctx,
    requireFamily: vi.fn(async (min?: string) => {
      if (min === "EDITOR" && !ctx.canEdit) throw new AccessError("Você não tem permissão para fazer isso.");
      return ctx;
    }),
    requireChild: vi.fn(async (childId: string, min?: string) => {
      if (min === "EDITOR" && !ctx.canEdit) throw new AccessError("Você não tem permissão para fazer isso.");
      if (childId !== "child1") throw new AccessError("Criança não encontrada nesta família.");
      return { ctx, child: { id: "child1", familyId: "fam1" } };
    }),
    prisma: {
      routine: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() },
      routineRun: { create: vi.fn() },
    },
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

import { createFromTemplate, deleteRoutine, duplicateRoutine, recordRoutineRun, saveRoutine } from "@/actions/rotinas";

function form(values: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

async function redirectOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    const digest = (e as { digest?: string }).digest ?? "";
    if (digest.startsWith("NEXT_REDIRECT")) return digest.split(";")[2];
    throw e;
  }
  throw new Error("esperava redirect");
}

const validRoutine = {
  childId: "child1",
  title: "Hora de dormir",
  kind: "ROTINA",
  period: "NOITE",
  emoji: "🌙",
  steps: JSON.stringify([
    { emoji: "🪥", text: "Escovar os dentes", minutes: "2" },
    { emoji: "🛏️", text: "Deitar", minutes: null },
  ]),
};

const familyScope = { child: { familyId: "fam1" } };

beforeEach(() => {
  vi.clearAllMocks();
  m.ctx.canEdit = true;
  m.ctx.role = "EDITOR";
});

describe("saveRoutine", () => {
  it("cria na criança da família, com passos numerados, e volta para a lista", async () => {
    m.prisma.routine.create.mockResolvedValue({ id: "r9" });
    const url = await redirectOf(saveRoutine(undefined, form(validRoutine)));
    expect(url).toBe("/rotinas?salvo=r9");
    expect(m.requireChild).toHaveBeenCalledWith("child1", "EDITOR");
    const data = m.prisma.routine.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ childId: "child1", title: "Hora de dormir", kind: "ROTINA", period: "NOITE", emoji: "🌙" });
    expect(data.steps.create).toEqual([
      { position: 0, emoji: "🪥", text: "Escovar os dentes", minutes: 2 },
      { position: 1, emoji: "🛏️", text: "Deitar", minutes: null },
    ]);
    // auditoria sem o título nem os passos
    const summary = m.audit.mock.calls[0][4] as string;
    expect(summary).not.toContain("dormir");
    expect(summary).not.toContain("Escovar");
    expect(m.revalidatePath).toHaveBeenCalledWith("/rotinas", "layout");
    expect(m.revalidatePath).toHaveBeenCalledWith("/");
  });

  it("recusa criança de outra família", async () => {
    const r = await saveRoutine(undefined, form({ ...validRoutine, childId: "outra" }));
    expect(r).toEqual({ error: "Criança não encontrada nesta família." });
    expect(m.prisma.routine.create).not.toHaveBeenCalled();
  });

  it("recusa quem só visualiza", async () => {
    m.ctx.canEdit = false;
    const r = await saveRoutine(undefined, form(validRoutine));
    expect(r?.error).toMatch(/permissão/);
    expect(m.prisma.routine.create).not.toHaveBeenCalled();
  });

  it("valida os passos no servidor", async () => {
    const r = await saveRoutine(undefined, form({ ...validRoutine, steps: "[]" }));
    expect(r?.error).toMatch(/pelo menos 1 passo/);
    const pd = await saveRoutine(undefined, form({ ...validRoutine, kind: "PRIMEIRO_DEPOIS", steps: JSON.stringify([{ emoji: "⭐", text: "a" }]) }));
    expect(pd?.error).toMatch(/exatamente 2/);
    expect(m.prisma.routine.create).not.toHaveBeenCalled();
  });

  it("edita só rotina da família e troca os passos de uma vez", async () => {
    m.prisma.routine.findFirst.mockResolvedValue({ id: "r1" });
    const url = await redirectOf(saveRoutine(undefined, form({ ...validRoutine, id: "r1", childId: "ignorado" })));
    expect(url).toBe("/rotinas?salvo=r1");
    expect(m.prisma.routine.findFirst.mock.calls[0][0].where).toEqual({ id: "r1", ...familyScope });
    const arg = m.prisma.routine.update.mock.calls[0][0];
    expect(arg.where).toEqual({ id: "r1" });
    expect(arg.data.steps.deleteMany).toEqual({});
    expect(arg.data.steps.create).toHaveLength(2);
    expect(arg.data).not.toHaveProperty("childId");
  });

  it("rotina de outra família na edição: erro, sem gravar", async () => {
    m.prisma.routine.findFirst.mockResolvedValue(null);
    const r = await saveRoutine(undefined, form({ ...validRoutine, id: "r1" }));
    expect(r?.error).toMatch(/não encontrada/);
    expect(m.prisma.routine.update).not.toHaveBeenCalled();
  });
});

describe("createFromTemplate", () => {
  it("copia o modelo e abre para editar", async () => {
    m.prisma.routine.create.mockResolvedValue({ id: "r5" });
    const url = await redirectOf(createFromTemplate(form({ template: "dentista", childId: "child1" })));
    expect(url).toBe("/rotinas/r5?modelo=1");
    const data = m.prisma.routine.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ childId: "child1", kind: "HISTORIA", title: "Ida ao dentista" });
    expect(data.steps.create[0]).toMatchObject({ position: 0 });
  });

  it("modelo inexistente ou criança de outra família não cria nada", async () => {
    expect(await redirectOf(createFromTemplate(form({ template: "nao-existe", childId: "child1" })))).toBe("/rotinas?erro=1");
    expect(await redirectOf(createFromTemplate(form({ template: "banho", childId: "outra" })))).toBe("/rotinas?erro=permissao");
    m.ctx.canEdit = false;
    expect(await redirectOf(createFromTemplate(form({ template: "banho", childId: "child1" })))).toBe("/rotinas?erro=permissao");
    expect(m.prisma.routine.create).not.toHaveBeenCalled();
  });
});

describe("duplicar e excluir", () => {
  it("duplica com os passos, na mesma criança", async () => {
    m.prisma.routine.findFirst.mockResolvedValue({
      id: "r1",
      childId: "child1",
      title: "Hora do banho",
      kind: "ROTINA",
      period: "NOITE",
      emoji: "🛁",
      steps: [
        { id: "s1", position: 0, emoji: "🚿", text: "Entrar no chuveiro", minutes: 10 },
        { id: "s2", position: 1, emoji: "🧖", text: "Secar", minutes: null },
      ],
    });
    m.prisma.routine.create.mockResolvedValue({ id: "r2" });
    const url = await redirectOf(duplicateRoutine(form({ id: "r1" })));
    expect(url).toBe("/rotinas/r2?copia=1");
    expect(m.prisma.routine.findFirst.mock.calls[0][0].where).toEqual({ id: "r1", ...familyScope });
    const data = m.prisma.routine.create.mock.calls[0][0].data;
    expect(data.title).toBe("Hora do banho (cópia)");
    expect(data.childId).toBe("child1");
    expect(data.steps.create).toEqual([
      { position: 0, emoji: "🚿", text: "Entrar no chuveiro", minutes: 10 },
      { position: 1, emoji: "🧖", text: "Secar", minutes: null },
    ]);
  });

  it("exclui só rotina da família", async () => {
    m.prisma.routine.findFirst.mockResolvedValue({ id: "r1", kind: "ROTINA" });
    expect(await redirectOf(deleteRoutine(form({ id: "r1" })))).toBe("/rotinas?excluida=1");
    expect(m.prisma.routine.findFirst.mock.calls[0][0].where).toEqual({ id: "r1", ...familyScope });
    expect(m.prisma.routine.delete).toHaveBeenCalledWith({ where: { id: "r1" } });

    m.prisma.routine.findFirst.mockResolvedValue(null);
    expect(await redirectOf(deleteRoutine(form({ id: "r-outra" })))).toBe("/rotinas?erro=1");
    expect(m.prisma.routine.delete).toHaveBeenCalledTimes(1);
  });

  it("id malformado não chega ao banco", async () => {
    expect(await redirectOf(deleteRoutine(form({ id: "a b/c" })))).toBe("/rotinas?erro=1");
    expect(m.prisma.routine.findFirst).not.toHaveBeenCalled();
  });
});

describe("recordRoutineRun", () => {
  const routine = (lastRun?: Date) => ({
    id: "r1",
    kind: "ROTINA",
    _count: { steps: 5 },
    runs: lastRun ? [{ completedAt: lastRun }] : [],
  });

  it("grava a conclusão ajustada ao total real de passos", async () => {
    m.prisma.routine.findFirst.mockResolvedValue(routine());
    m.prisma.routineRun.create.mockResolvedValue({ id: "run1" });
    expect(await recordRoutineRun({ routineId: "r1", stepsDone: 20 })).toEqual({ saved: true });
    expect(m.prisma.routine.findFirst.mock.calls[0][0].where).toEqual({ id: "r1", ...familyScope });
    expect(m.prisma.routineRun.create.mock.calls[0][0].data).toMatchObject({ routineId: "r1", stepsDone: 5, stepsTotal: 5 });
    expect(m.audit).toHaveBeenCalledWith(m.ctx, "CREATE", "RoutineRun", "run1", expect.any(String));
  });

  it("quem só visualiza usa sem gravar", async () => {
    m.ctx.canEdit = false;
    expect(await recordRoutineRun({ routineId: "r1", stepsDone: 5 })).toEqual({ saved: false });
    expect(m.prisma.routineRun.create).not.toHaveBeenCalled();
  });

  it("toque repetido em menos de 1 minuto não duplica", async () => {
    m.prisma.routine.findFirst.mockResolvedValue(routine(new Date(Date.now() - 10_000)));
    expect(await recordRoutineRun({ routineId: "r1", stepsDone: 5 })).toEqual({ saved: true });
    expect(m.prisma.routineRun.create).not.toHaveBeenCalled();
  });

  it("entrada inválida ou rotina de outra família: não grava", async () => {
    expect((await recordRoutineRun({ routineId: "../x", stepsDone: 1 })).saved).toBe(false);
    expect((await recordRoutineRun({ routineId: "r1", stepsDone: -1 })).saved).toBe(false);
    m.prisma.routine.findFirst.mockResolvedValue(null);
    expect(await recordRoutineRun({ routineId: "r1", stepsDone: 1 })).toEqual({ saved: false, error: "Esta rotina não existe mais." });
    expect(m.prisma.routineRun.create).not.toHaveBeenCalled();
  });

  it("sessão vencida não tira a criança da tela (sem redirect)", async () => {
    m.requireFamily.mockImplementationOnce(async () => m.redirect("/login"));
    const r = await recordRoutineRun({ routineId: "r1", stepsDone: 1 });
    expect(r.saved).toBe(false);
    expect(r.error).toMatch(/sessão/);
  });
});
