import { beforeEach, describe, expect, it, vi } from "vitest";
import { decryptOpt } from "./crypto";

/*
 * Server actions do Diário com banco e acesso simulados: o marco do
 * desenvolvimento fica ligado ao registro de conquista pelo id do registro
 * (Milestone.logId), nunca pelo horário, e o texto da conquista (cifrado)
 * nunca vira título do marco em texto puro.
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
  const child = { id: "c1", familyId: "fam1", name: "Lucas", nickname: null };
  const prisma = {
    logEntry: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() },
    milestone: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() },
    foodItem: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    $transaction: vi.fn(),
  };
  return {
    AccessError,
    ctx,
    child,
    prisma,
    requireFamily: vi.fn(async (_min?: string) => ctx),
    requireChild: vi.fn(async (childId: string, _min?: string) => {
      if (childId !== "c1") throw new AccessError("Criança não encontrada nesta família.");
      return { ctx, child };
    }),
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

import { deleteLog, saveLog } from "@/actions/diario";

function form(values: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

async function redirectOf(p: Promise<unknown>): Promise<string> {
  try {
    const r = await p;
    throw new Error(`esperava redirect, veio ${JSON.stringify(r)}`);
  } catch (e) {
    const digest = (e as { digest?: string }).digest;
    if (!digest) throw e;
    return String(digest).split(";")[2];
  }
}

const NOTE = "Conseguiu tomar o remédio sem vomitar e dormiu a noite toda";
const conquest = (over: Record<string, string> = {}) =>
  form({ type: "CONQUISTA", childId: "c1", date: "2026-10-01", time: "14:30", note: NOTE, ...over });

const existingLog = {
  id: "logA",
  childId: "c1",
  type: "CONQUISTA",
  occurredAt: new Date("2026-10-01T17:30:00Z"),
};

beforeEach(() => {
  vi.clearAllMocks();
  m.prisma.$transaction.mockImplementation(async (fn: (tx: typeof m.prisma) => unknown) => fn(m.prisma));
  m.prisma.logEntry.create.mockResolvedValue({ id: "logNovo" });
  m.prisma.milestone.findFirst.mockResolvedValue(null);
});

describe("saveLog: conquista que vira marco", () => {
  it("na criação grava o id do registro no marco, título pela área e texto só cifrado", async () => {
    const url = await redirectOf(saveLog(undefined, conquest({ milestone: "on", milestoneArea: "AUTONOMIA" })));
    expect(url).toBe("/diario?salvo=logNovo");
    const data = m.prisma.milestone.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ childId: "c1", logId: "logNovo", title: "Conquista: Autonomia", area: "AUTONOMIA" });
    // o texto da conquista não aparece em claro em nenhum campo do marco
    expect(JSON.stringify(data)).not.toContain("remédio");
    expect(data.note).not.toBe(NOTE);
    expect(decryptOpt(data.note)).toBe(NOTE);
  });

  it("usa o nome curto digitado pela pessoa", async () => {
    await redirectOf(saveLog(undefined, conquest({ milestone: "on", milestoneArea: "SONO", milestoneTitle: "Dormiu sozinho" })));
    expect(m.prisma.milestone.create.mock.calls[0][0].data).toMatchObject({ title: "Dormiu sozinho", logId: "logNovo" });
  });

  it("na edição acha o marco pelo id do registro, não pelo horário", async () => {
    m.prisma.logEntry.findFirst.mockResolvedValue({ ...existingLog });
    m.prisma.milestone.findFirst.mockResolvedValue({ id: "mA", childId: "c1", logId: "logA" });
    const url = await redirectOf(
      saveLog(undefined, conquest({ id: "logA", milestone: "on", milestoneArea: "COMUNICACAO", milestoneTitle: "Primeira palavra" }))
    );
    expect(url).toBe("/diario/logA?atualizado=1");
    expect(m.prisma.milestone.findFirst).toHaveBeenCalledWith({ where: { childId: "c1", logId: "logA" } });
    expect(m.prisma.milestone.update.mock.calls[0][0]).toMatchObject({
      where: { id: "mA" },
      data: { title: "Primeira palavra", area: "COMUNICACAO" },
    });
    expect(m.prisma.milestone.create).not.toHaveBeenCalled();
  });

  it("registro sem marco ligado não mexe no marco de outro registro do mesmo minuto", async () => {
    m.prisma.logEntry.findFirst.mockResolvedValue({ ...existingLog });
    // nenhum marco tem logId = logA (o marco do mesmo minuto é de outro registro)
    m.prisma.milestone.findFirst.mockResolvedValue(null);
    await redirectOf(saveLog(undefined, conquest({ id: "logA" })));
    expect(m.prisma.milestone.findFirst.mock.calls[0][0].where).toEqual({ childId: "c1", logId: "logA" });
    expect(m.prisma.milestone.delete).not.toHaveBeenCalled();
    expect(m.prisma.milestone.update).not.toHaveBeenCalled();
  });

  it("marcar como marco na edição cria o marco já ligado ao registro", async () => {
    m.prisma.logEntry.findFirst.mockResolvedValue({ ...existingLog });
    await redirectOf(saveLog(undefined, conquest({ id: "logA", milestone: "on", milestoneArea: "MOTOR" })));
    expect(m.prisma.milestone.create.mock.calls[0][0].data).toMatchObject({ childId: "c1", logId: "logA", title: "Conquista: Motor" });
  });

  it("desmarcar apaga só o marco ligado a este registro", async () => {
    m.prisma.logEntry.findFirst.mockResolvedValue({ ...existingLog });
    m.prisma.milestone.findFirst.mockResolvedValue({ id: "mA", childId: "c1", logId: "logA" });
    await redirectOf(saveLog(undefined, conquest({ id: "logA" })));
    expect(m.prisma.milestone.delete).toHaveBeenCalledWith({ where: { id: "mA" } });
  });
});

describe("deleteLog", () => {
  it("exclui o registro e o marco ligado a ele pelo id", async () => {
    m.prisma.logEntry.findFirst.mockResolvedValue({ ...existingLog });
    m.prisma.milestone.findFirst.mockResolvedValue({ id: "mA", childId: "c1", logId: "logA" });
    const url = await redirectOf(deleteLog(form({ id: "logA" })));
    expect(url).toBe("/diario?excluido=1");
    expect(m.prisma.logEntry.findFirst).toHaveBeenCalledWith({ where: { id: "logA", child: { familyId: "fam1" } } });
    expect(m.prisma.milestone.findFirst).toHaveBeenCalledWith({ where: { childId: "c1", logId: "logA" } });
    expect(m.prisma.milestone.delete).toHaveBeenCalledWith({ where: { id: "mA" } });
    expect(m.prisma.logEntry.delete).toHaveBeenCalledWith({ where: { id: "logA" } });
  });

  it("sem marco ligado, só o registro sai", async () => {
    m.prisma.logEntry.findFirst.mockResolvedValue({ ...existingLog });
    await redirectOf(deleteLog(form({ id: "logA" })));
    expect(m.prisma.milestone.delete).not.toHaveBeenCalled();
    expect(m.prisma.logEntry.delete).toHaveBeenCalledWith({ where: { id: "logA" } });
  });
});
