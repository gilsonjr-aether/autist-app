import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseLocalDate, parseLocalDateTime, todayKey, addDays } from "./dates";

/*
 * Testes de comportamento das server actions da Agenda e do feed .ics,
 * com banco e controle de acesso simulados. Conferem o escopo por família,
 * a criptografia das observações e as regras de presença.
 */

const m = vi.hoisted(() => {
  class AccessError extends Error {}
  const ctx = {
    user: { id: "u1" },
    family: { id: "fam1", name: "Família", calendarToken: "cm1defaultcuidtoken000000" },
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
      event: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn(), findMany: vi.fn() },
      contact: { findFirst: vi.fn() },
      eventAttendance: { upsert: vi.fn(), deleteMany: vi.fn(), count: vi.fn(), updateMany: vi.fn() },
      family: { update: vi.fn(), findUnique: vi.fn() },
      $transaction: vi.fn(),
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

import {
  clearAttendance,
  createEvent,
  deleteEvent,
  recordAttendance,
  rotateCalendarToken,
  stopRecurrence,
  updateEvent,
} from "@/actions/agenda";
import { GET } from "@/app/api/calendario/[token]/route";

function form(values: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

const validEvent = {
  title: "Fono com a Ana",
  type: "TERAPIA",
  childId: "child1",
  date: "2026-10-05",
  time: "14:00",
  durationMin: "50",
  recurrence: "WEEKLY",
  remindMin: "60",
  notes: "levar o relatório da escola",
};

/** Data local (YYYY-MM-DD) daqui a `days` dias. */
function toLocalDateInputFromToday(days: number): string {
  return todayKey(addDays(parseLocalDate(todayKey()), days));
}

async function redirectOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    return String((e as { digest?: string }).digest).split(";")[2];
  }
  throw new Error("esperava redirect");
}

const weekly = {
  id: "ev1",
  familyId: "fam1",
  type: "TERAPIA",
  startsAt: parseLocalDateTime("2026-01-05", "14:00"),
  durationMin: 50,
  allDay: false,
  recurrence: "WEEKLY",
  recurrenceUntil: null,
  deletedAt: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  m.ctx.role = "OWNER";
  m.prisma.$transaction.mockImplementation(async (fn: (tx: typeof m.prisma) => unknown) => fn(m.prisma));
  m.prisma.eventAttendance.count.mockResolvedValue(0);
});

describe("createEvent", () => {
  it("grava na família ativa, cifra as observações e redireciona", async () => {
    m.prisma.event.create.mockResolvedValue({ id: "new1" });
    const url = await redirectOf(createEvent(undefined, form(validEvent)));
    expect(url).toBe("/agenda/new1?salvo=1");
    expect(m.requireChild).toHaveBeenCalledWith("child1", "EDITOR");
    const data = m.prisma.event.create.mock.calls[0][0].data;
    expect(data.familyId).toBe("fam1");
    expect(data.childId).toBe("child1");
    expect(data.createdById).toBe("u1");
    expect(data.startsAt.toISOString()).toBe("2026-10-05T17:00:00.000Z");
    expect(data.durationMin).toBe(50);
    expect(data.remindMin).toBe(60);
    expect(data.notes).toMatch(/^v1:/);
    expect(data.notes).not.toContain("relatório");
    expect(m.audit).toHaveBeenCalledWith(m.ctx, "CREATE", "Event", "new1", expect.not.stringContaining("Fono"));
    expect(m.revalidatePath).toHaveBeenCalledWith("/agenda");
    expect(m.revalidatePath).toHaveBeenCalledWith("/");
  });

  it("compromisso da família toda exige EDITOR e fica sem criança", async () => {
    m.prisma.event.create.mockResolvedValue({ id: "new2" });
    await redirectOf(createEvent(undefined, form({ ...validEvent, childId: "familia", allDay: "on", time: "" })));
    expect(m.requireFamily).toHaveBeenCalledWith("EDITOR");
    const data = m.prisma.event.create.mock.calls[0][0].data;
    expect(data.childId).toBeNull();
    expect(data.allDay).toBe(true);
    expect(data.durationMin).toBeNull();
    expect(data.startsAt.toISOString()).toBe("2026-10-05T03:00:00.000Z");
  });

  it("recusa criança de outra família", async () => {
    const r = await createEvent(undefined, form({ ...validEvent, childId: "child-de-outra-familia" }));
    expect(r).toEqual({ error: "Criança não encontrada nesta família." });
    expect(m.prisma.event.create).not.toHaveBeenCalled();
  });

  it("recusa profissional de outra família", async () => {
    m.prisma.contact.findFirst.mockResolvedValue(null);
    const r = await createEvent(undefined, form({ ...validEvent, contactId: "c-x" }));
    expect(r?.error).toMatch(/Profissional não encontrado/);
    expect(m.prisma.contact.findFirst).toHaveBeenCalledWith({ where: { id: "c-x", familyId: "fam1" }, select: { id: true } });
    expect(m.prisma.event.create).not.toHaveBeenCalled();
  });

  it("devolve erro de validação em português", async () => {
    const r = await createEvent(undefined, form({ ...validEvent, time: "" }));
    expect(r?.error).toMatch(/Informe a hora/);
  });
});

describe("updateEvent / deleteEvent", () => {
  it("só edita compromisso da família ativa", async () => {
    m.prisma.event.findFirst.mockResolvedValue(null);
    const r = await updateEvent(undefined, form({ ...validEvent, id: "ev-de-outra" }));
    expect(r?.error).toMatch(/não encontrado/);
    expect(m.prisma.event.findFirst).toHaveBeenCalledWith({ where: { id: "ev-de-outra", familyId: "fam1", deletedAt: null } });
    expect(m.prisma.event.update).not.toHaveBeenCalled();
  });

  it("edita e limpa a data final quando deixa de repetir", async () => {
    m.prisma.event.findFirst.mockResolvedValue({ ...weekly });
    const url = await redirectOf(updateEvent(undefined, form({ ...validEvent, id: "ev1", recurrence: "NONE", recurrenceUntil: "2026-12-01" })));
    expect(url).toBe("/agenda/ev1?salvo=1");
    const call = m.prisma.event.update.mock.calls[0][0];
    expect(call.where).toEqual({ id: "ev1" });
    expect(call.data.recurrenceUntil).toBeNull();
  });

  const pastDay = toLocalDateInputFromToday(-2);
  const single = {
    ...weekly,
    recurrence: "NONE",
    startsAt: parseLocalDateTime(pastDay, "14:00"),
  };

  it("compromisso único com presença anotada: mudar o horário leva a presença junto", async () => {
    m.prisma.event.findFirst.mockResolvedValue({ ...single });
    const url = await redirectOf(
      updateEvent(undefined, form({ ...validEvent, id: "ev1", recurrence: "NONE", date: pastDay, time: "14:30" }))
    );
    expect(url).toBe("/agenda/ev1?salvo=1");
    const newStart = parseLocalDateTime(pastDay, "14:30");
    expect(m.prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(m.prisma.event.update.mock.calls[0][0].data.startsAt).toEqual(newStart);
    expect(m.prisma.eventAttendance.count).toHaveBeenCalledWith({ where: { eventId: "ev1", occurrenceAt: newStart } });
    expect(m.prisma.eventAttendance.updateMany).toHaveBeenCalledWith({
      where: { eventId: "ev1", occurrenceAt: single.startsAt },
      data: { occurrenceAt: newStart },
    });
  });

  it("não sobrescreve presença que já exista no novo horário", async () => {
    m.prisma.event.findFirst.mockResolvedValue({ ...single });
    m.prisma.eventAttendance.count.mockResolvedValue(1);
    await redirectOf(updateEvent(undefined, form({ ...validEvent, id: "ev1", recurrence: "NONE", date: pastDay, time: "14:30" })));
    expect(m.prisma.event.update).toHaveBeenCalledTimes(1);
    expect(m.prisma.eventAttendance.updateMany).not.toHaveBeenCalled();
  });

  it("indo para um horário que ainda não chegou, “Aconteceu”/“Faltamos” ficam onde estavam", async () => {
    m.prisma.event.findFirst.mockResolvedValue({ ...single });
    const future = toLocalDateInputFromToday(30);
    await redirectOf(updateEvent(undefined, form({ ...validEvent, id: "ev1", recurrence: "NONE", date: future })));
    expect(m.prisma.eventAttendance.updateMany.mock.calls[0][0].where).toEqual({
      eventId: "ev1",
      occurrenceAt: single.startsAt,
      status: { notIn: ["REALIZADA", "FALTA"] },
    });
  });

  it("sem mudar o horário (ou em série que se repete) não mexe na presença", async () => {
    m.prisma.event.findFirst.mockResolvedValue({ ...single });
    await redirectOf(
      updateEvent(undefined, form({ ...validEvent, id: "ev1", recurrence: "NONE", date: pastDay, title: "Fono (sala 2)" }))
    );
    m.prisma.event.findFirst.mockResolvedValue({ ...weekly });
    await redirectOf(updateEvent(undefined, form({ ...validEvent, id: "ev1", time: "15:00" })));
    expect(m.prisma.$transaction).not.toHaveBeenCalled();
    expect(m.prisma.eventAttendance.updateMany).not.toHaveBeenCalled();
    expect(m.prisma.event.update).toHaveBeenCalledTimes(2);
  });

  it("exclusão é reversível (deletedAt)", async () => {
    m.prisma.event.findFirst.mockResolvedValue({ ...weekly });
    const url = await redirectOf(deleteEvent(undefined, form({ id: "ev1" })));
    expect(url).toBe("/agenda?excluido=1");
    expect(m.prisma.event.update.mock.calls[0][0].data.deletedAt).toBeInstanceOf(Date);
    expect(m.audit).toHaveBeenCalledWith(m.ctx, "DELETE", "Event", "ev1", expect.any(String));
  });
});

describe("stopRecurrence", () => {
  it("encerra ontem", async () => {
    m.prisma.event.findFirst.mockResolvedValue({ ...weekly });
    await redirectOf(stopRecurrence(undefined, form({ id: "ev1" })));
    const until = m.prisma.event.update.mock.calls[0][0].data.recurrenceUntil as Date;
    expect(until.getTime()).toBe(addDays(parseLocalDate(todayKey()), -1).getTime());
  });
  it("não encerra série que ainda não começou", async () => {
    m.prisma.event.findFirst.mockResolvedValue({ ...weekly, startsAt: addDays(new Date(), 3) });
    const r = await stopRecurrence(undefined, form({ id: "ev1" }));
    expect(r?.error).toMatch(/Excluir/);
    expect(m.prisma.event.update).not.toHaveBeenCalled();
  });
});

describe("presença", () => {
  const past = parseLocalDateTime("2026-01-12", "14:00"); // 2ª ocorrência da série

  it("grava (upsert) uma ocorrência real", async () => {
    m.prisma.event.findFirst.mockResolvedValue({ ...weekly });
    const r = await recordAttendance(undefined, form({ eventId: "ev1", occurrenceAt: past.toISOString(), status: "REALIZADA" }));
    expect(r?.ok).toMatch(/Aconteceu/);
    expect(m.prisma.eventAttendance.upsert).toHaveBeenCalledWith({
      where: { eventId_occurrenceAt: { eventId: "ev1", occurrenceAt: past } },
      create: { eventId: "ev1", occurrenceAt: past, status: "REALIZADA" },
      update: { status: "REALIZADA" },
    });
  });

  it("recusa data que não é da série", async () => {
    m.prisma.event.findFirst.mockResolvedValue({ ...weekly });
    const wrong = parseLocalDateTime("2026-01-13", "14:00");
    const r = await recordAttendance(undefined, form({ eventId: "ev1", occurrenceAt: wrong.toISOString(), status: "FALTA" }));
    expect(r?.error).toMatch(/não faz parte/);
    expect(m.prisma.eventAttendance.upsert).not.toHaveBeenCalled();
  });

  it("futuro: só cancelada/remarcada", async () => {
    const start = parseLocalDateTime(todayKey(addDays(new Date(), 7)), "14:00");
    m.prisma.event.findFirst.mockResolvedValue({ ...weekly, startsAt: start });
    const done = await recordAttendance(undefined, form({ eventId: "ev1", occurrenceAt: start.toISOString(), status: "REALIZADA" }));
    expect(done?.error).toMatch(/depois que o horário chegar/);
    const cancel = await recordAttendance(undefined, form({ eventId: "ev1", occurrenceAt: start.toISOString(), status: "CANCELADA" }));
    expect(cancel?.ok).toBeTruthy();
  });

  it("status inválido", async () => {
    const r = await recordAttendance(undefined, form({ eventId: "ev1", occurrenceAt: past.toISOString(), status: "OUTRO" }));
    expect(r?.error).toBe("Escolha o que aconteceu");
  });

  it("desfazer filtra pela família", async () => {
    m.prisma.event.findFirst.mockResolvedValue(null);
    const r = await clearAttendance(undefined, form({ eventId: "ev-x", occurrenceAt: past.toISOString() }));
    expect(r?.error).toMatch(/não encontrado/);
    expect(m.prisma.eventAttendance.deleteMany).not.toHaveBeenCalled();
  });
});

describe("rotateCalendarToken", () => {
  it("exige OWNER e grava token forte", async () => {
    const r = await rotateCalendarToken(undefined, new FormData());
    expect(m.requireFamily).toHaveBeenCalledWith("OWNER");
    const token = m.prisma.family.update.mock.calls[0][0].data.calendarToken as string;
    expect(token).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(r?.ok).toMatch(/Link criado/);
  });
  it("sem permissão devolve mensagem", async () => {
    m.requireFamily.mockRejectedValueOnce(new m.AccessError("Você não tem permissão para fazer isso."));
    const r = await rotateCalendarToken(undefined, new FormData());
    expect(r).toEqual({ error: "Você não tem permissão para fazer isso." });
    expect(m.prisma.family.update).not.toHaveBeenCalled();
  });
});

describe("GET /api/calendario/[token]", () => {
  const strong = "A".repeat(16) + "b_-9".repeat(4);
  const call = (token: string) =>
    GET(new Request(`https://app.exemplo.com/api/calendario/${token}`, { headers: { host: "app.exemplo.com" } }), {
      params: Promise.resolve({ token }),
    });

  it("token fraco ou desconhecido → 404 sem consultar eventos", async () => {
    expect((await call("curto")).status).toBe(404);
    expect(m.prisma.family.findUnique).not.toHaveBeenCalled();
    m.prisma.family.findUnique.mockResolvedValue(null);
    expect((await call(strong)).status).toBe(404);
    expect(m.prisma.event.findMany).not.toHaveBeenCalled();
  });

  it("devolve text/calendar com os eventos da família, sem observações", async () => {
    m.prisma.family.findUnique.mockResolvedValue({ id: "fam1" });
    m.prisma.event.findMany.mockResolvedValue([
      {
        ...weekly,
        title: "Fono",
        location: "Clínica Sol",
        remindMin: 30,
        updatedAt: new Date("2026-10-01T00:00:00Z"),
        notes: "v1:segredo",
        child: { name: "Maria Luísa", nickname: null },
        contact: { name: "Ana", kind: "FONO" },
        attendance: [{ occurrenceAt: parseLocalDateTime("2026-01-12", "14:00") }],
      },
    ]);
    const res = await call(`${strong}.ics`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/calendar; charset=utf-8");
    const body = await res.text();
    expect(m.prisma.family.findUnique).toHaveBeenCalledWith({ where: { calendarToken: strong }, select: { id: true } });
    expect(m.prisma.event.findMany.mock.calls[0][0].where).toMatchObject({ familyId: "fam1", deletedAt: null });
    expect(body).toContain("SUMMARY:🧩 Fono · Maria");
    expect(body).toContain("EXDATE:20260112T170000Z");
    expect(body).toContain("TRIGGER:-PT30M");
    expect(body).toContain("URL:https://app.exemplo.com/agenda/ev1");
    expect(body).not.toContain("segredo");
  });
});
