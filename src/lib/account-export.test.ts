import { beforeEach, describe, expect, it, vi } from "vitest";
import { encrypt } from "./crypto";
import { FORBIDDEN_EXPORT_KEYS, forbiddenExportKeys } from "./account";

/*
 * "Baixar meus dados": o arquivo abre os campos cifrados, inclui só as
 * famílias em que a pessoa registra (OWNER/EDITOR) e nunca pede ao banco
 * hashes, segredos ou tokens.
 */

const m = vi.hoisted(() => ({
  prisma: {
    membership: { findMany: vi.fn() },
    selfCareCheckin: { findMany: vi.fn() },
    loginEvent: { findMany: vi.fn() },
    auditLog: { findMany: vi.fn() },
    invite: { findMany: vi.fn() },
    contact: { findMany: vi.fn() },
    event: { findMany: vi.fn() },
    child: { findMany: vi.fn() },
  },
}));

vi.mock("./db", () => ({ prisma: m.prisma }));

import { buildAccountExport } from "./account-export";

const d = (s: string) => new Date(s);

const user = {
  id: "ana",
  name: "Ana Paula",
  email: "ana@exemplo.com",
  createdAt: d("2026-01-10T12:00:00Z"),
  consentAt: d("2026-01-10T12:00:00Z"),
  aiConsent: false,
  theme: "dark",
  totpEnabled: true,
  recoveryCodeHash: "$2b$12$segredo",
};

function child() {
  return {
    id: "c1",
    name: "Theo",
    nickname: null,
    birthDate: d("2020-05-01T03:00:00Z"),
    emoji: "🦖",
    diagnosisStatus: "DIAGNOSTICADO",
    diagnosisDate: null,
    supportLevel: "NIVEL_1",
    communication: "POUCO_VERBAL",
    school: null,
    schoolGrade: null,
    likes: encrypt("Dinossauros e trens"),
    dislikes: null,
    sensory: null,
    calming: encrypt("Abafador e colo"),
    communicationTips: null,
    allergies: null,
    healthNotes: null,
    healthPlan: encrypt("Plano X 123"),
    createdAt: d("2026-01-10T12:00:00Z"),
    updatedAt: d("2026-01-10T12:00:00Z"),
    archivedAt: null,
    logs: [
      {
        authorId: "ana",
        type: "CRISE",
        occurredAt: d("2026-10-01T18:00:00Z"),
        mood: null,
        intensity: 2,
        durationMin: 15,
        triggers: ["BARULHO"],
        helped: ["FONE"],
        location: "MERCADO",
        antecedent: encrypt("Fila do caixa"),
        behavior: null,
        consequence: null,
        sleepStart: null,
        sleepEnd: null,
        wakings: null,
        sleepQuality: null,
        foodStatus: null,
        foods: [],
        healthTags: [],
        note: encrypt("Passou rápido"),
        createdAt: d("2026-10-01T18:05:00Z"),
        updatedAt: d("2026-10-01T18:05:00Z"),
      },
    ],
    foods: [],
    milestones: [{ title: "Pediu água", area: "COMUNICACAO", achievedAt: d("2026-09-01T12:00:00Z"), note: encrypt("Com gesto"), createdAt: d("2026-09-01T12:00:00Z") }],
    medications: [],
    documents: [],
    questions: [{ text: encrypt("Pode tirar o glúten?"), forKind: "NUTRICIONISTA", answer: null, answeredAt: null, createdAt: d("2026-09-02T12:00:00Z") }],
    routines: [],
    rights: [],
    shareLinks: [],
  };
}

/** Todas as chaves pedidas em `select`, em qualquer nível. */
function selectedKeys(calls: unknown[][]): string[] {
  const keys: string[] = [];
  const walk = (v: unknown) => {
    if (v && typeof v === "object") {
      for (const [k, child] of Object.entries(v)) {
        keys.push(k);
        walk(child);
      }
    }
  };
  for (const call of calls) walk((call[0] as { select?: unknown }).select);
  return keys;
}

beforeEach(() => {
  vi.clearAllMocks();
  m.prisma.membership.findMany.mockImplementation(async (args: { where: { userId?: string; familyId?: string } }) => {
    if (args.where.userId) {
      return [
        { role: "OWNER", relation: "MAE", createdAt: d("2026-01-10T12:00:00Z"), family: { id: "f1", name: "Família do Theo", createdAt: d("2026-01-10T12:00:00Z") } },
        { role: "VIEWER", relation: "TERAPEUTA", createdAt: d("2026-02-01T12:00:00Z"), family: { id: "f2", name: "Família da Lua", createdAt: d("2026-02-01T12:00:00Z") } },
      ];
    }
    return [
      { userId: "ana", role: "OWNER", relation: "MAE", createdAt: d("2026-01-10T12:00:00Z"), user: { name: "Ana Paula" } },
      { userId: "vo", role: "EDITOR", relation: "AVO", createdAt: d("2026-01-11T12:00:00Z"), user: { name: "Vó Maria" } },
    ];
  });
  m.prisma.selfCareCheckin.findMany.mockResolvedValue([
    { createdAt: d("2026-10-02T12:00:00Z"), energy: 2, stress: 4, sleep: 2, support: null, note: encrypt("Dia puxado") },
  ]);
  m.prisma.loginEvent.findMany.mockResolvedValue([
    {
      createdAt: d("2026-10-06T12:00:00Z"),
      success: true,
      reason: "PASSWORD_OK",
      ip: "189.45.1.2",
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
    },
  ]);
  m.prisma.auditLog.findMany.mockResolvedValue([
    { action: "EXPORT", entity: "User", summary: "Cópia dos dados baixada", familyId: null, createdAt: d("2026-10-05T12:00:00Z") },
    { action: "CREATE", entity: "LogEntry", summary: "Registro de crise", familyId: "f1", createdAt: d("2026-10-01T18:05:00Z") },
    { action: "UPDATE", entity: "User", summary: "Resumo com IA ativado", familyId: null, createdAt: d("2026-09-01T12:00:00Z") },
    { action: "LEAVE", entity: "Membership", summary: "Saiu da família", familyId: "f-antiga", createdAt: d("2026-08-01T12:00:00Z") },
  ]);
  m.prisma.invite.findMany.mockResolvedValue([
    {
      label: "Vó Maria",
      role: "EDITOR",
      relation: "AVO",
      createdAt: d("2026-01-11T10:00:00Z"),
      expiresAt: d("2026-01-18T10:00:00Z"),
      usedAt: d("2026-01-11T12:00:00Z"),
      revokedAt: null,
      family: { name: "Família do Theo" },
    },
    {
      label: "Babá",
      role: "VIEWER",
      relation: null,
      createdAt: d("2026-10-06T10:00:00Z"),
      expiresAt: d("2026-10-13T10:00:00Z"),
      usedAt: null,
      revokedAt: null,
      family: { name: "Família do Theo" },
    },
  ]);
  m.prisma.contact.findMany.mockResolvedValue([
    {
      childId: "c1",
      name: "Dra. Carla",
      kind: "FONO",
      phone: "11 99999-0000",
      email: null,
      address: null,
      notes: encrypt("Atende às terças"),
      isEmergency: false,
      createdAt: d("2026-03-01T12:00:00Z"),
      updatedAt: d("2026-03-01T12:00:00Z"),
    },
  ]);
  m.prisma.event.findMany.mockResolvedValue([
    {
      childId: "c1",
      title: "Fono",
      type: "TERAPIA",
      startsAt: d("2026-10-06T13:00:00Z"),
      durationMin: 45,
      allDay: false,
      location: null,
      notes: encrypt("Levar o caderno"),
      recurrence: "WEEKLY",
      recurrenceUntil: null,
      remindMin: 60,
      createdAt: d("2026-03-01T12:00:00Z"),
      updatedAt: d("2026-03-01T12:00:00Z"),
      deletedAt: null,
      contact: { name: "Dra. Carla" },
      attendance: [{ occurrenceAt: d("2026-09-29T13:00:00Z"), status: "REALIZADA", note: null, createdAt: d("2026-09-29T15:00:00Z") }],
    },
  ]);
  m.prisma.child.findMany.mockResolvedValue([child()]);
});

describe("buildAccountExport", () => {
  it("monta a conta sem hashes nem segredos", async () => {
    const out = await buildAccountExport(user, d("2026-10-07T12:00:00Z"));
    expect(forbiddenExportKeys(out)).toEqual([]);
    const text = JSON.stringify(out);
    expect(text).not.toContain("$2b$12$segredo");
    expect(out.conta).toMatchObject({
      nome: "Ana Paula",
      email: "ana@exemplo.com",
      verificacaoEmDuasEtapas: "Ativa",
      codigoDeRecuperacao: "Gerado",
      tema: "Escuro",
    });
  });

  it("nunca pede ao banco campos proibidos", async () => {
    await buildAccountExport(user);
    const keys = [
      ...selectedKeys(m.prisma.membership.findMany.mock.calls),
      ...selectedKeys(m.prisma.selfCareCheckin.findMany.mock.calls),
      ...selectedKeys(m.prisma.loginEvent.findMany.mock.calls),
      ...selectedKeys(m.prisma.auditLog.findMany.mock.calls),
      ...selectedKeys(m.prisma.invite.findMany.mock.calls),
      ...selectedKeys(m.prisma.contact.findMany.mock.calls),
      ...selectedKeys(m.prisma.event.findMany.mock.calls),
      ...selectedKeys(m.prisma.child.findMany.mock.calls),
    ];
    expect(keys.length).toBeGreaterThan(50);
    for (const banned of FORBIDDEN_EXPORT_KEYS) expect(keys).not.toContain(banned);
  });

  it("só inclui dados de famílias em que a pessoa registra", async () => {
    const out = await buildAccountExport(user);
    expect(m.prisma.child.findMany).toHaveBeenCalledTimes(1);
    expect(m.prisma.child.findMany.mock.calls[0][0].where).toEqual({ familyId: "f1" });
    expect(m.prisma.event.findMany.mock.calls[0][0].where).toEqual({ familyId: "f1" });
    const familias = out.familias as { nome: string }[];
    expect(familias.map((f) => f.nome)).toEqual(["Família do Theo"]);
    const participacoes = (out.conta as { participacoes: { familia: string; dadosIncluidos: boolean }[] }).participacoes;
    expect(participacoes).toEqual([
      expect.objectContaining({ familia: "Família do Theo", dadosIncluidos: true }),
      expect.objectContaining({ familia: "Família da Lua", dadosIncluidos: false }),
    ]);
  });

  it("abre os campos cifrados e traduz as opções", async () => {
    const out = await buildAccountExport(user);
    const text = JSON.stringify(out);
    for (const plain of ["Dinossauros e trens", "Plano X 123", "Fila do caixa", "Passou rápido", "Com gesto", "Pode tirar o glúten?", "Levar o caderno", "Atende às terças", "Dia puxado"]) {
      expect(text).toContain(plain);
    }
    expect(text).not.toMatch(/"v1:/);

    const fam = (out.familias as Record<string, unknown>[])[0];
    expect(fam.seuPapel).toBe("Responsável principal");
    expect(fam.pessoas).toEqual([
      expect.objectContaining({ nome: "Ana Paula", papel: "Responsável principal", relacao: "Mãe" }),
      expect.objectContaining({ nome: "Vó Maria", papel: "Pode registrar e editar" }),
    ]);
    const agenda = fam.agenda as Record<string, unknown>[];
    expect(agenda[0]).toMatchObject({ tipo: "Terapia", crianca: "Theo", repeticao: "Toda semana", profissional: "Dra. Carla" });
    expect(agenda[0].presenca).toEqual([expect.objectContaining({ situacao: "Aconteceu" })]);

    const theo = (fam.criancas as Record<string, unknown>[])[0];
    expect(theo.ficha).toMatchObject({ doQueGosta: "Dinossauros e trens", oQueAcalma: "Abafador e colo", perfilSensorial: null });
    const diario = theo.diario as Record<string, unknown>[];
    expect(diario[0]).toMatchObject({
      tipo: "Crise",
      quemRegistrou: "Ana Paula",
      intensidade: { valor: 2, texto: "Moderada" },
      gatilhos: ["Barulho"],
      oQueAjudou: ["Abafador de ruído"],
      local: "Mercado / loja",
      antes: "Fila do caixa",
    });
    // campos vazios de outros tipos de registro não poluem o arquivo
    expect(diario[0]).not.toHaveProperty("humor");
    expect(diario[0]).not.toHaveProperty("alimentos");

    const acesso = (out.historicoDeAcessos as Record<string, unknown>[])[0];
    expect(acesso).toMatchObject({ deuCerto: true, oQueAconteceu: "Entrada com senha", aparelho: "iPhone · Safari" });
  });

  it("inclui a atividade da pessoa e os convites que ela criou, sem token", async () => {
    const out = await buildAccountExport(user, d("2026-10-07T12:00:00Z"));
    expect(m.prisma.auditLog.findMany.mock.calls[0][0].where).toEqual({ userId: "ana" });
    expect(m.prisma.invite.findMany.mock.calls[0][0].where).toEqual({ createdById: "ana" });
    expect(Object.keys(m.prisma.invite.findMany.mock.calls[0][0].select)).not.toContain("tokenHash");

    const atividade = out.atividade as Record<string, unknown>[];
    expect(atividade).toHaveLength(4);
    expect(atividade[0]).toMatchObject({ quando: "2026-10-05T12:00:00.000Z", detalhe: "Cópia dos dados baixada", acao: "EXPORT", area: "User" });
    expect(atividade[0]).not.toHaveProperty("familia");
    expect(atividade[1]).toMatchObject({ oQueFez: "adicionou um registro do diário", familia: "Família do Theo" });
    expect(atividade[3]).toMatchObject({ oQueFez: "saiu da família", familia: "Família de que você não participa mais" });

    expect(out.convitesCriados).toEqual([
      expect.objectContaining({ familia: "Família do Theo", paraQuem: "Vó Maria", papel: "Pode registrar e editar", relacao: "Avó / Avô", situacao: "Aceito" }),
      expect.objectContaining({ paraQuem: "Babá", papel: "Só visualiza", relacao: null, situacao: "Esperando resposta", canceladoEm: null }),
    ]);
    expect(forbiddenExportKeys(out)).toEqual([]);
  });

  it("histórico de acessos sem corte por quantidade, com os bloqueios pelo e-mail", async () => {
    await buildAccountExport(user);
    const args = m.prisma.loginEvent.findMany.mock.calls[0][0];
    expect(args.take).toBeUndefined();
    expect(args.where).toEqual({
      OR: [{ userId: "ana" }, { userId: null, email: "ana@exemplo.com", reason: "RATE_LIMIT" }],
    });
  });
});
