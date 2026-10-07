import { beforeEach, describe, expect, it, vi } from "vitest";
import { addDays, parseLocalDate, parseLocalDateTime, toLocalDateInput, todayKey } from "./dates";
import { decrypt } from "./crypto";

/*
 * Testes de comportamento das server actions de Saúde, com banco e acesso
 * simulados: escopo por criança/família, criptografia, validação dos
 * horários de dose e auditoria sem dado sensível.
 */

const m = vi.hoisted(() => {
  class AccessError extends Error {}
  // $transaction(fn) roda fn com o próprio prisma simulado
  const prismaRef: { current: unknown } = { current: null };
  const ctx = {
    user: { id: "u1" },
    family: { id: "fam1", name: "Família", calendarToken: "x" },
    role: "OWNER",
    canEdit: true,
    isOwner: true,
    families: [],
  };
  return {
    AccessError,
    ctx,
    requireFamily: vi.fn(async (_min?: string) => ctx),
    requireChild: vi.fn(async (childId: string, _min?: string) => {
      if (childId !== "child1") throw new AccessError("Criança não encontrada nesta família.");
      return { ctx, child: { id: "child1", familyId: "fam1" } };
    }),
    prisma: {
      $transaction: vi.fn(async (fn: (tx: unknown) => unknown) => fn(prismaRef.current)),
      medication: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() },
      medicationDose: {
        upsert: vi.fn(),
        deleteMany: vi.fn(),
        findFirst: vi.fn(async (_args?: unknown) => null as unknown),
        findMany: vi.fn(async (_args?: unknown) => [] as unknown[]),
        updateMany: vi.fn(),
      },
      childDocument: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() },
      contact: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() },
      child: { findFirst: vi.fn() },
      question: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn(), delete: vi.fn(), count: vi.fn() },
    },
    audit: vi.fn(),
    revalidatePath: vi.fn(),
    redirect: vi.fn((url: string) => {
      const e = new Error("NEXT_REDIRECT") as Error & { digest: string };
      e.digest = `NEXT_REDIRECT;replace;${url};307;`;
      throw e;
    }),
    prismaRef,
  };
});
m.prismaRef.current = m.prisma;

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

import {
  answerQuestion,
  createQuestion,
  deleteContact,
  deleteMedication,
  recordDose,
  saveContact,
  saveDocument,
  saveMedication,
  setMedicationActive,
  undoDose,
} from "@/actions/saude";

function form(entries: [string, string][] | Record<string, string>): FormData {
  const fd = new FormData();
  const list = Array.isArray(entries) ? entries : Object.entries(entries);
  for (const [k, v] of list) fd.append(k, v);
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

const med = {
  id: "med1",
  childId: "child1",
  name: "Remédio X",
  dosage: "5 mg",
  times: ["08:00", "20:00"],
  active: true,
  startDate: null as Date | null,
  endDate: null as Date | null,
  notes: null,
};

/** Nenhum resumo de auditoria pode conter o texto sensível informado. */
function expectAuditClean(...secrets: string[]) {
  for (const call of m.audit.mock.calls) {
    const summary = String(call[4] ?? "");
    for (const s of secrets) expect(summary).not.toContain(s);
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  m.prisma.medicationDose.findFirst.mockResolvedValue(null);
  m.prisma.medicationDose.findMany.mockResolvedValue([]);
});

describe("medicações", () => {
  it("cadastra na criança da família, cifra observações, ordena horários e redireciona", async () => {
    m.prisma.medication.create.mockResolvedValue({ id: "new1" });
    const url = await redirectOf(
      saveMedication(
        undefined,
        form([
          ["childId", "child1"],
          ["name", "Remédio X"],
          ["dosage", "5 mg"],
          ["times[]", "20:00"],
          ["times[]", "08:00"],
          ["notes", "dar depois do café"],
        ])
      )
    );
    expect(url).toBe("/saude/medicacoes/new1?salvo=1");
    expect(m.requireChild).toHaveBeenCalledWith("child1", "EDITOR");
    const data = m.prisma.medication.create.mock.calls[0][0].data;
    expect(data.childId).toBe("child1");
    expect(data.times).toEqual(["08:00", "20:00"]);
    expect(data.notes).toMatch(/^v1:/);
    expect(decrypt(data.notes)).toBe("dar depois do café");
    expectAuditClean("Remédio X", "café");
  });

  it("edição busca o remédio SEMPRE junto com a criança", async () => {
    m.prisma.medication.findFirst.mockResolvedValue(null);
    const r = await saveMedication(undefined, form({ childId: "child1", id: "medX", name: "A", dosage: "1" }));
    expect(r).toEqual({ error: "Remédio não encontrado. Ele pode ter sido excluído." });
    expect(m.prisma.medication.findFirst).toHaveBeenCalledWith({ where: { id: "medX", childId: "child1" } });
    expect(m.prisma.medication.update).not.toHaveBeenCalled();
  });

  it("criança de outra família é recusada", async () => {
    const r = await saveMedication(undefined, form({ childId: "child2", name: "A", dosage: "1" }));
    expect(r).toEqual({ error: "Criança não encontrada nesta família." });
    expect(m.prisma.medication.create).not.toHaveBeenCalled();
  });

  it("encerrar grava o fim como hoje", async () => {
    m.prisma.medication.findFirst.mockResolvedValue({ ...med });
    const url = await redirectOf(setMedicationActive(undefined, form({ childId: "child1", id: "med1", active: "0" })));
    expect(url).toBe("/saude/medicacoes/med1?encerrada=1");
    const data = m.prisma.medication.update.mock.calls[0][0].data;
    expect(data.active).toBe(false);
    expect(data.endDate.toISOString()).toBe(parseLocalDate(todayKey()).toISOString());
  });

  it("editar um remédio encerrado não deixa o fim no futuro", async () => {
    m.prisma.medication.findFirst.mockResolvedValue({ ...med, active: false, endDate: parseLocalDate(todayKey()) });
    const future = toLocalDateInput(addDays(new Date(), 60));
    await redirectOf(saveMedication(undefined, form({ childId: "child1", id: "med1", name: "A", dosage: "1", endDate: future })));
    const data = m.prisma.medication.update.mock.calls[0][0].data;
    expect(toLocalDateInput(data.endDate)).toBe(todayKey());
  });

  it("editar um remédio encerrado com fim vazio mantém o fim gravado (não estende até hoje)", async () => {
    const end = parseLocalDate("2026-03-31");
    m.prisma.medication.findFirst.mockResolvedValue({ ...med, active: false, endDate: end });
    await redirectOf(saveMedication(undefined, form({ childId: "child1", id: "med1", name: "A", dosage: "1", notes: "nova obs" })));
    const data = m.prisma.medication.update.mock.calls[0][0].data;
    expect(data.endDate.toISOString()).toBe(end.toISOString());
  });

  describe("trocar horários de um remédio em uso", () => {
    const today = todayKey();
    const yesterday = toLocalDateInput(addDays(parseLocalDate(today), -1));
    const tomorrow = toLocalDateInput(addDays(parseLocalDate(today), 1));
    const edit = (times: string[], extra: Record<string, string> = {}) =>
      form([
        ["childId", "child1"],
        ["id", "med1"],
        ["name", "Remédio X"],
        ["dosage", "10 mg"],
        ["startDate", "2026-01-01"],
        ...times.map((t) => ["times[]", t] as [string, string]),
        ...Object.entries(extra),
      ]);

    it("com doses já marcadas: encerra o registro antigo ontem e cria um novo a partir de hoje", async () => {
      m.prisma.medication.findFirst.mockResolvedValue({ ...med, times: ["08:00"], startDate: parseLocalDate("2026-01-01") });
      m.prisma.medicationDose.findFirst.mockResolvedValue({ id: "dose-antiga" });
      m.prisma.medication.create.mockResolvedValue({ id: "med2" });
      const url = await redirectOf(saveMedication(undefined, edit(["09:00"])));
      expect(url).toBe("/saude/medicacoes/med2?salvo=1&horarios=1");
      expect(m.prisma.medicationDose.findFirst.mock.calls[0][0]).toMatchObject({
        where: { medicationId: "med1", scheduledAt: { lt: parseLocalDate(today) } },
      });
      // antigo: só encerra, mantendo horários, dose e início
      expect(m.prisma.medication.update).toHaveBeenCalledWith({
        where: { id: "med1" },
        data: { active: false, endDate: parseLocalDate(yesterday) },
      });
      const created = m.prisma.medication.create.mock.calls[0][0].data;
      expect(created).toMatchObject({ childId: "child1", times: ["09:00"], dosage: "10 mg", active: true });
      expect(created.startDate.toISOString()).toBe(parseLocalDate(today).toISOString());
      expect(m.prisma.medicationDose.updateMany).toHaveBeenCalledWith({
        where: { medicationId: "med1", scheduledAt: { gte: parseLocalDate(today) } },
        data: { medicationId: "med2" },
      });
      expectAuditClean("Remédio X");
    });

    it("hoje já marcado num horário que sai: os novos valem a partir de amanhã", async () => {
      m.prisma.medication.findFirst.mockResolvedValue({ ...med, times: ["08:00"] });
      m.prisma.medicationDose.findMany.mockResolvedValue([{ scheduledAt: parseLocalDateTime(today, "08:00") }]);
      m.prisma.medication.create.mockResolvedValue({ id: "med2" });
      await redirectOf(saveMedication(undefined, edit(["09:00"])));
      expect(m.prisma.medication.update.mock.calls[0][0].data.endDate.toISOString()).toBe(parseLocalDate(today).toISOString());
      expect(m.prisma.medication.create.mock.calls[0][0].data.startDate.toISOString()).toBe(parseLocalDate(tomorrow).toISOString());
    });

    it("sem nenhuma dose marcada: edita o mesmo registro", async () => {
      m.prisma.medication.findFirst.mockResolvedValue({ ...med, times: ["08:00"] });
      const url = await redirectOf(saveMedication(undefined, edit(["09:00"])));
      expect(url).toBe("/saude/medicacoes/med1?salvo=1");
      expect(m.prisma.medication.create).not.toHaveBeenCalled();
      expect(m.prisma.medication.update.mock.calls[0][0].data.times).toEqual(["09:00"]);
    });

    it("mesmos horários não consultam doses nem criam registro", async () => {
      m.prisma.medication.findFirst.mockResolvedValue({ ...med, times: ["08:00", "20:00"] });
      await redirectOf(saveMedication(undefined, edit(["20:00", "8:00"])));
      expect(m.prisma.medicationDose.findFirst).not.toHaveBeenCalled();
      expect(m.prisma.medication.create).not.toHaveBeenCalled();
      expect(m.prisma.medication.update).toHaveBeenCalledTimes(1);
    });
  });

  describe("reativar", () => {
    const today = todayKey();

    it("parou antes de hoje: cria um registro novo e não mexe no início do antigo", async () => {
      const start = parseLocalDate("2026-01-01");
      const end = parseLocalDate("2026-03-31");
      m.prisma.medication.findFirst.mockResolvedValue({ ...med, active: false, startDate: start, endDate: end, notes: "v1:cifrado", prescriber: "Dra. Bia" });
      m.prisma.medication.create.mockResolvedValue({ id: "med2" });
      const url = await redirectOf(setMedicationActive(undefined, form({ childId: "child1", id: "med1", active: "1" })));
      expect(url).toBe("/saude/medicacoes/med2?reativada=1");
      expect(m.prisma.medication.update).not.toHaveBeenCalled();
      const data = m.prisma.medication.create.mock.calls[0][0].data;
      expect(data).toMatchObject({ childId: "child1", name: "Remédio X", times: ["08:00", "20:00"], notes: "v1:cifrado", active: true, endDate: null });
      expect(data.startDate.toISOString()).toBe(parseLocalDate(today).toISOString());
    });

    it("parou hoje: reativa o mesmo registro mantendo o início", async () => {
      const start = parseLocalDate("2026-01-01");
      m.prisma.medication.findFirst.mockResolvedValue({ ...med, active: false, startDate: start, endDate: parseLocalDate(today) });
      const url = await redirectOf(setMedicationActive(undefined, form({ childId: "child1", id: "med1", active: "1" })));
      expect(url).toBe("/saude/medicacoes/med1?reativada=1");
      expect(m.prisma.medication.create).not.toHaveBeenCalled();
      expect(m.prisma.medication.update).toHaveBeenCalledWith({ where: { id: "med1" }, data: { active: true, endDate: null, startDate: start } });
    });
  });

  it("excluir filtra pela criança", async () => {
    m.prisma.medication.findFirst.mockResolvedValue({ id: "med1" });
    const url = await redirectOf(deleteMedication(undefined, form({ childId: "child1", id: "med1" })));
    expect(url).toBe("/saude/medicacoes?excluida=1");
    expect(m.prisma.medication.findFirst.mock.calls[0][0].where).toEqual({ id: "med1", childId: "child1" });
    expect(m.prisma.medication.delete).toHaveBeenCalledWith({ where: { id: "med1" } });
  });
});

describe("doses", () => {
  const today = todayKey();

  it("marca como dada com upsert por remédio + horário previsto", async () => {
    m.prisma.medication.findFirst.mockResolvedValue({ ...med });
    const r = await recordDose(undefined, form({ childId: "child1", medicationId: "med1", day: today, time: "08:00", status: "DADA" }));
    expect(r).toEqual({ ok: "Anotado: dose dada ✅" });
    const arg = m.prisma.medicationDose.upsert.mock.calls[0][0];
    const at = parseLocalDateTime(today, "08:00");
    expect(arg.where).toEqual({ medicationId_scheduledAt: { medicationId: "med1", scheduledAt: at } });
    expect(arg.create).toMatchObject({ medicationId: "med1", scheduledAt: at, status: "DADA", authorId: "u1" });
    expect(arg.create.givenAt).toBeInstanceOf(Date);
    expect(m.prisma.medication.findFirst).toHaveBeenCalledWith({ where: { id: "med1", childId: "child1" } });
  });

  it("dose esquecida de ontem guarda o horário previsto como hora dada", async () => {
    m.prisma.medication.findFirst.mockResolvedValue({ ...med });
    const yesterday = toLocalDateInput(addDays(parseLocalDate(today), -1));
    await recordDose(undefined, form({ childId: "child1", medicationId: "med1", day: yesterday, time: "20:00", status: "DADA" }));
    const arg = m.prisma.medicationDose.upsert.mock.calls[0][0];
    expect(arg.create.givenAt.toISOString()).toBe(parseLocalDateTime(yesterday, "20:00").toISOString());
  });

  it("não foi dada não tem hora", async () => {
    m.prisma.medication.findFirst.mockResolvedValue({ ...med });
    await recordDose(undefined, form({ childId: "child1", medicationId: "med1", day: today, time: "08:00", status: "PULADA" }));
    expect(m.prisma.medicationDose.upsert.mock.calls[0][0].create.givenAt).toBeNull();
  });

  it("recusa horário que não é do remédio, dia futuro e dia antigo demais", async () => {
    m.prisma.medication.findFirst.mockResolvedValue({ ...med });
    const wrong = await recordDose(undefined, form({ childId: "child1", medicationId: "med1", day: today, time: "09:00", status: "DADA" }));
    expect(wrong?.error).toMatch(/não faz parte/);
    const tomorrow = toLocalDateInput(addDays(parseLocalDate(today), 1));
    const future = await recordDose(undefined, form({ childId: "child1", medicationId: "med1", day: tomorrow, time: "08:00", status: "DADA" }));
    expect(future?.error).toMatch(/não chegaram/);
    const old = toLocalDateInput(addDays(parseLocalDate(today), -45));
    const tooOld = await recordDose(undefined, form({ childId: "child1", medicationId: "med1", day: old, time: "08:00", status: "DADA" }));
    expect(tooOld?.error).toMatch(/últimos 30 dias/);
    expect(m.prisma.medicationDose.upsert).not.toHaveBeenCalled();
  });

  it("recusa remédio encerrado depois do fim", async () => {
    const yesterday = parseLocalDate(toLocalDateInput(addDays(parseLocalDate(today), -1)));
    m.prisma.medication.findFirst.mockResolvedValue({ ...med, active: false, endDate: yesterday });
    const r = await recordDose(undefined, form({ childId: "child1", medicationId: "med1", day: today, time: "08:00", status: "DADA" }));
    expect(r?.error).toMatch(/não faz parte/);
  });

  it("remédio de outra criança não é encontrado", async () => {
    m.prisma.medication.findFirst.mockResolvedValue(null);
    const r = await recordDose(undefined, form({ childId: "child1", medicationId: "medOutro", day: today, time: "08:00", status: "DADA" }));
    expect(r?.error).toMatch(/não encontrado/);
  });

  it("desfazer apaga só aquele horário", async () => {
    m.prisma.medication.findFirst.mockResolvedValue({ ...med });
    const r = await undoDose(undefined, form({ childId: "child1", medicationId: "med1", day: today, time: "20:00" }));
    expect(r).toEqual({ ok: "Marcação desfeita." });
    expect(m.prisma.medicationDose.deleteMany).toHaveBeenCalledWith({
      where: { medicationId: "med1", scheduledAt: parseLocalDateTime(today, "20:00") },
    });
  });
});

describe("documentos", () => {
  it("usa o tipo como nome quando vazio e cifra observações", async () => {
    m.prisma.childDocument.create.mockResolvedValue({ id: "d1" });
    const url = await redirectOf(
      saveDocument(undefined, form({ childId: "child1", kind: "LAUDO", expiresAt: "2027-01-31", notes: "pasta azul" }))
    );
    expect(url).toBe("/saude/documentos?salvo=1");
    const data = m.prisma.childDocument.create.mock.calls[0][0].data;
    expect(data.title).toBe("Laudo");
    expect(data.childId).toBe("child1");
    expect(data.expiresAt.toISOString()).toBe(parseLocalDate("2027-01-31").toISOString());
    expect(decrypt(data.notes)).toBe("pasta azul");
    expectAuditClean("pasta azul");
  });
});

describe("equipe", () => {
  it("contato fica na família ativa; criança de outra família é recusada", async () => {
    m.prisma.child.findFirst.mockResolvedValue(null);
    const r = await saveContact(undefined, form({ name: "Ana", kind: "FONO", childId: "childOutra" }));
    expect(r).toEqual({ error: "Criança não encontrada nesta família." });
    expect(m.prisma.child.findFirst).toHaveBeenCalledWith({ where: { id: "childOutra", familyId: "fam1" }, select: { id: true } });
    expect(m.prisma.contact.create).not.toHaveBeenCalled();
  });

  it("cria com observações cifradas e exige EDITOR", async () => {
    m.prisma.contact.create.mockResolvedValue({ id: "c1" });
    const url = await redirectOf(
      saveContact(undefined, form({ name: "Ana", kind: "FONO", childId: "familia", phone: "(11) 98765-4321", notes: "atende terça", isEmergency: "on" }))
    );
    expect(url).toBe("/saude/equipe?salvo=1");
    expect(m.requireFamily).toHaveBeenCalledWith("EDITOR");
    const data = m.prisma.contact.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ familyId: "fam1", childId: null, isEmergency: true, phone: "(11) 98765-4321" });
    expect(decrypt(data.notes)).toBe("atende terça");
    expectAuditClean("Ana", "terça");
  });

  it("volta para o cartão quando veio de lá; destino fora da lista é ignorado", async () => {
    m.prisma.contact.create.mockResolvedValue({ id: "c1" });
    const back = await redirectOf(saveContact(undefined, form({ name: "Vó Lia", kind: "REDE_APOIO", childId: "familia", voltar: "/crianca/cartao" })));
    expect(back).toBe("/crianca/cartao");
    const evil = await redirectOf(saveContact(undefined, form({ name: "Vó Lia", kind: "REDE_APOIO", childId: "familia", voltar: "https://mal.example" })));
    expect(evil).toBe("/saude/equipe?salvo=1");
  });

  it("excluir busca pela família", async () => {
    m.prisma.contact.findFirst.mockResolvedValue(null);
    const r = await deleteContact(undefined, form({ id: "c9" }));
    expect(r).toEqual({ error: "Contato não encontrado. Ele pode já ter sido excluído." });
    expect(m.prisma.contact.findFirst.mock.calls[0][0].where).toEqual({ id: "c9", familyId: "fam1" });
  });
});

describe("perguntas", () => {
  it("cifra a pergunta", async () => {
    m.prisma.question.count.mockResolvedValue(0);
    m.prisma.question.create.mockResolvedValue({ id: "q1" });
    const r = await createQuestion(undefined, form({ childId: "child1", text: "Pode tomar com leite?", forKind: "NEUROPEDIATRA" }));
    expect(r?.ok).toBeTruthy();
    const data = m.prisma.question.create.mock.calls[0][0].data;
    expect(decrypt(data.text)).toBe("Pode tomar com leite?");
    expect(data.forKind).toBe("NEUROPEDIATRA");
    expectAuditClean("leite");
  });

  it("responder cifra a resposta e marca a data", async () => {
    m.prisma.question.findFirst.mockResolvedValue({ id: "q1" });
    const r = await answerQuestion(undefined, form({ childId: "child1", id: "q1", answer: "Pode sim" }));
    expect(r?.ok).toBeTruthy();
    expect(m.prisma.question.findFirst.mock.calls[0][0].where).toEqual({ id: "q1", childId: "child1" });
    const data = m.prisma.question.update.mock.calls[0][0].data;
    expect(decrypt(data.answer)).toBe("Pode sim");
    expect(data.answeredAt).toBeInstanceOf(Date);
  });
});
