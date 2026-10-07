import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseLocalDate, parseLocalDateTime } from "./dates";

/*
 * loadHomeData com um Prisma de mentira: confere a montagem do painel
 * (agenda, presença pendente, remédios, rotinas, semana, avisos, primeiros
 * passos) e que toda consulta sai filtrada pela família/criança/usuário.
 */

type Args = { where?: Record<string, unknown> } | undefined;

const db = vi.hoisted(() => ({
  event: { findMany: vi.fn(), findFirst: vi.fn() },
  eventAttendance: { findMany: vi.fn() },
  medication: { findMany: vi.fn() },
  medicationDose: { findMany: vi.fn() },
  routine: { findMany: vi.fn(), findFirst: vi.fn() },
  logEntry: { findMany: vi.fn(), findFirst: vi.fn() },
  childDocument: { findMany: vi.fn() },
  question: { count: vi.fn() },
  selfCareCheckin: { findFirst: vi.fn() },
  membership: { count: vi.fn() },
  invite: { count: vi.fn() },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));

import { loadHomeData } from "./home";
import type { ChildRow, FamilyContext } from "./access";

const at = (date: string, time: string) => parseLocalDateTime(date, time);
const NOW = at("2026-10-06", "14:10"); // terça, à tarde

const ctxOf = (role: "OWNER" | "EDITOR" | "VIEWER", user: Record<string, unknown> = {}) =>
  ({
    user: { id: "u1", name: "Ana Souza", recoveryCodeHash: "hash", totpEnabled: false, ...user },
    family: { id: "f1", name: "Família de Leo", calendarToken: "t" },
    role,
    canEdit: role !== "VIEWER",
    isOwner: role === "OWNER",
    families: [{ id: "f1", name: "Família de Leo", role }],
  }) as unknown as FamilyContext;

const child = { id: "c1", familyId: "f1", name: "Leonardo Souza", nickname: "Leo", likes: "v1:cifrado", calming: null } as unknown as ChildRow;

const ev = (id: string, title: string, type: string, startsAt: Date, extra: Record<string, unknown> = {}) => ({
  id,
  title,
  type,
  startsAt,
  durationMin: 50,
  allDay: false,
  recurrence: "NONE",
  recurrenceUntil: null,
  deletedAt: null,
  location: null,
  child: null,
  contact: null,
  ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  const fono = ev("e1", "Fono", "TERAPIA", at("2026-09-29", "09:00"), {
    recurrence: "WEEKLY",
    child: { name: "Leonardo", nickname: "Leo", emoji: "🦖", color: "#3b82a0" },
  });
  db.event.findMany.mockResolvedValue([
    fono,
    ev("e4", "Pediatra", "CONSULTA", at("2026-10-05", "10:00")),
    ev("e3", "Parque", "LAZER", at("2026-10-04", "10:00")),
    ev("e2", "Reunião na escola", "ESCOLA", at("2026-10-06", "15:00")),
  ]);
  db.eventAttendance.findMany.mockResolvedValue([{ eventId: "e1", occurrenceAt: at("2026-09-29", "09:00"), status: "REALIZADA" }]);
  db.medication.findMany.mockResolvedValue([
    { id: "m1", name: "Remédio A", dosage: "5 mg", times: ["20:00", "08:00"], active: true, startDate: null, endDate: null },
    { id: "m2", name: "Remédio B", dosage: "1 gota", times: ["09:00"], active: false, startDate: null, endDate: parseLocalDate("2026-10-01") },
    { id: "m3", name: "Remédio C", dosage: "2 ml", times: ["10:00"], active: true, startDate: parseLocalDate("2026-10-10"), endDate: null },
  ]);
  db.medicationDose.findMany.mockResolvedValue([{ medicationId: "m1", scheduledAt: at("2026-10-06", "08:00"), status: "DADA" }]);
  db.routine.findMany.mockResolvedValue([
    { id: "r1", title: "Acordar", emoji: "🌞", kind: "ROTINA", period: "MANHA", _count: { steps: 5 } },
    { id: "r2", title: "Lição", emoji: "✏️", kind: "ROTINA", period: "TARDE", _count: { steps: 3 } },
    { id: "r3", title: "Dentista", emoji: "🦷", kind: "HISTORIA", period: "QUALQUER", _count: { steps: 6 } },
    { id: "r4", title: "Vazia", emoji: "⭐", kind: "ROTINA", period: "TARDE", _count: { steps: 0 } },
  ]);
  const log = (type: string, date: string, extra: Record<string, unknown> = {}) => ({
    type,
    occurredAt: at(date, "10:00"),
    triggers: [],
    helped: [],
    healthTags: [],
    ...extra,
  });
  db.logEntry.findMany.mockResolvedValue([
    log("CRISE", "2026-09-24", { intensity: 2 }),
    log("CRISE", "2026-09-25", { intensity: 2 }),
    log("CRISE", "2026-09-27", { intensity: 3 }),
    log("CRISE", "2026-09-29", { intensity: 1 }),
    log("CRISE", "2026-10-02", { intensity: 2 }),
    log("HUMOR", "2026-10-03", { mood: 4 }),
    log("HUMOR", "2026-10-04", { mood: 3 }),
    log("CRISE", "2026-10-05", { intensity: 1 }),
    log("HUMOR", "2026-10-06", { mood: 5 }),
  ]);
  db.logEntry.findFirst.mockImplementation(async (args: Args) =>
    args?.where?.id === "l9" ? { id: "l9", type: "HUMOR" } : { id: "any" }
  );
  db.childDocument.findMany.mockResolvedValue([
    { kind: "RECEITA", title: "Receita", expiresAt: parseLocalDate("2026-10-20"), issuedAt: null, createdAt: parseLocalDate("2026-09-20") },
    { kind: "LAUDO", title: "Laudo", expiresAt: parseLocalDate("2026-10-01"), issuedAt: null, createdAt: parseLocalDate("2025-10-01") },
    { kind: "CARTEIRINHA_PLANO", title: "Carteirinha", expiresAt: parseLocalDate("2026-12-31"), issuedAt: null, createdAt: parseLocalDate("2026-01-01") },
    // receita antiga vencida, já substituída pela nova: não entra no aviso
    { kind: "RECEITA", title: "Receita velha", expiresAt: parseLocalDate("2026-08-20"), issuedAt: null, createdAt: parseLocalDate("2026-07-20") },
  ]);
  db.question.count.mockResolvedValue(2);
  db.selfCareCheckin.findFirst.mockResolvedValue(null);
  db.event.findFirst.mockResolvedValue({ id: "e1" });
  db.routine.findFirst.mockResolvedValue({ id: "r1" });
  db.membership.count.mockResolvedValue(1);
  db.invite.count.mockResolvedValue(0);
});

describe("loadHomeData", () => {
  it("monta o painel do dia", async () => {
    const d = await loadHomeData(ctxOf("OWNER"), child, { now: NOW, savedId: "l9" });

    expect(d.today).toBe("2026-10-06");
    expect(d.childName).toBe("Leo");

    // Hoje: a terapia semanal (9h) e a reunião (15h)
    expect(d.todayOccurrences.map((o) => `${o.event.id} ${o.start.toISOString()}`)).toEqual([
      `e1 ${at("2026-10-06", "09:00").toISOString()}`,
      `e2 ${at("2026-10-06", "15:00").toISOString()}`,
    ]);
    // Como foi?: só terapia/consulta que já terminou e não tem presença (mais recente primeiro)
    expect(d.pending.map((o) => o.event.id)).toEqual(["e1", "e4"]);
    expect(d.attendance.get(`e1:${at("2026-09-29", "09:00").toISOString()}`)).toBe("REALIZADA");

    // Remédios: só o que vale hoje, em ordem de horário
    expect(d.meds).toMatchObject({ total: 2, recorded: 1, ongoing: 2 });
    expect(d.meds?.doses.map((x) => `${x.time} ${x.name} ${x.state}`)).toEqual(["08:00 Remédio A DADA", "20:00 Remédio A DEPOIS"]);

    // Rotinas: tarde ou qualquer hora; rotina sem passos não conta
    expect(d.routines).toMatchObject({ period: "TARDE", total: 3 });
    expect(d.routines.forNow.map((r) => r.id)).toEqual(["r2", "r3"]);

    // Semana: 30/09 a 06/10 x 23/09 a 29/09
    expect(d.week).toMatchObject({ crises: 2, previousCrises: 4, logs: 5, hasLogs: true });
    expect(d.week.insights.length).toBeLessThanOrEqual(2);

    // Avisos
    expect(d.alerts.docs).toEqual({ expired: 1, soon: 1, first: { title: "Laudo", label: "Venceu há 5 dias" } });
    expect(d.alerts.pendingQuestions).toBe(2);
    expect(d.alerts.showCheckin).toBe(true);

    // Primeiros passos: ficha, agenda, diário, rotina e código de recuperação
    expect(d.firstSteps.done).toBe(5);
    expect(d.firstSteps.steps.filter((s) => !s.done).map((s) => s.key)).toEqual(["CONVITE", "DUAS_ETAPAS"]);
    expect(d.firstSteps.visible).toBe(true);

    expect(d.saved).toEqual({ id: "l9", type: "HUMOR" });
  });

  it("toda consulta sai filtrada pela família, criança ou pelo próprio usuário", async () => {
    await loadHomeData(ctxOf("EDITOR"), child, { now: NOW, savedId: "l9" });
    const where = (fn: { mock: { calls: unknown[][] } }, i = 0) => (fn.mock.calls[i][0] as { where: Record<string, unknown> }).where;
    const childScope = { childId: "c1", child: { familyId: "f1" } };

    expect(where(db.event.findMany)).toMatchObject({ familyId: "f1", deletedAt: null });
    expect(JSON.stringify(where(db.event.findMany))).toContain('{"childId":"c1"},{"childId":null}');
    expect(where(db.eventAttendance.findMany)).toMatchObject({ event: { familyId: "f1" } });
    expect(where(db.medication.findMany)).toMatchObject(childScope);
    expect(where(db.medicationDose.findMany)).toMatchObject({ medication: childScope });
    expect(where(db.routine.findMany)).toMatchObject(childScope);
    expect(where(db.logEntry.findMany)).toMatchObject(childScope);
    expect(where(db.childDocument.findMany)).toMatchObject(childScope);
    expect(where(db.question.count)).toMatchObject({ ...childScope, answeredAt: null });
    expect(where(db.selfCareCheckin.findFirst)).toMatchObject({ userId: "u1" });
    expect(where(db.event.findFirst)).toMatchObject({ familyId: "f1" });
    expect(where(db.routine.findFirst)).toMatchObject({ child: { familyId: "f1" } });
    expect(where(db.membership.count)).toEqual({ familyId: "f1" });
    expect(where(db.invite.count)).toEqual({ familyId: "f1" });
    const logFirsts = db.logEntry.findFirst.mock.calls.map((c) => (c[0] as { where: Record<string, unknown> }).where);
    expect(logFirsts).toContainEqual({ child: { familyId: "f1" } });
    expect(logFirsts).toContainEqual({ id: "l9", ...childScope });
    // Nada de campo cifrado sendo lido na tela inicial
    const logSelect = (db.logEntry.findMany.mock.calls[0][0] as { select: Record<string, unknown> }).select;
    for (const f of ["note", "antecedent", "behavior", "consequence"]) expect(logSelect).not.toHaveProperty(f);
  });

  it("quem só visualiza: sem Como foi?, sem convite de check-in, passos só da conta", async () => {
    const d = await loadHomeData(ctxOf("VIEWER", { recoveryCodeHash: null, totpEnabled: true }), child, { now: NOW });
    expect(d.pending).toEqual([]);
    expect(d.alerts.showCheckin).toBe(false);
    expect(d.firstSteps.steps.map((s) => s.key)).toEqual(["RECUPERACAO", "DUAS_ETAPAS"]);
    expect(d.firstSteps.done).toBe(1);
    expect(d.saved).toBeNull();
    // sem ?salvo não procura registro salvo
    expect(db.logEntry.findFirst.mock.calls.every((c) => !("id" in ((c[0] as Args)?.where ?? {})))).toBe(true);
  });

  it("família nova: tudo vazio, sem remédios, check-in já feito", async () => {
    db.event.findMany.mockResolvedValue([]);
    db.eventAttendance.findMany.mockResolvedValue([]);
    db.medication.findMany.mockResolvedValue([]);
    db.medicationDose.findMany.mockResolvedValue([]);
    db.routine.findMany.mockResolvedValue([]);
    db.logEntry.findMany.mockResolvedValue([]);
    db.logEntry.findFirst.mockResolvedValue(null);
    db.childDocument.findMany.mockResolvedValue([]);
    db.question.count.mockResolvedValue(0);
    db.selfCareCheckin.findFirst.mockResolvedValue({ id: "s1" });
    db.event.findFirst.mockResolvedValue(null);
    db.routine.findFirst.mockResolvedValue(null);
    db.invite.count.mockResolvedValue(1);
    const fresh = { ...child, likes: null, calming: null } as unknown as ChildRow;
    const d = await loadHomeData(ctxOf("OWNER", { recoveryCodeHash: null }), fresh, { now: at("2026-10-06", "07:30") });
    expect(d.todayOccurrences).toEqual([]);
    expect(d.pending).toEqual([]);
    expect(d.meds).toBeNull();
    expect(d.routines).toMatchObject({ period: "MANHA", total: 0, forNow: [] });
    expect(d.week).toMatchObject({ crises: 0, previousCrises: 0, logs: 0, hasLogs: false });
    expect(d.alerts).toEqual({ docs: null, pendingQuestions: 0, showCheckin: false });
    // convite criado conta como "convidar alguém"
    expect(d.firstSteps.steps.filter((s) => s.done).map((s) => s.key)).toEqual(["CONVITE"]);
  });
});
