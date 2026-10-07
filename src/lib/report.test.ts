import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseLocalDate, parseLocalDateTime } from "./dates";
import { computePatterns, type LogLite } from "./patterns";
import {
  AI_ABC_MAX_CHARS,
  AI_MAX_CRISES,
  attendanceByType,
  buildAiPayload,
  cleanTimes,
  combineAdherence,
  dayKeysInRange,
  inlineParts,
  isValidDay,
  isWellFormedToken,
  makeNameScrubber,
  medicationAdherence,
  medicationInEffect,
  overallPresence,
  parseSummary,
  periodText,
  presetRange,
  rangeFromKeys,
  resolveReportRange,
  shareLinkStatus,
  summaryPlainText,
  truncateText,
  whatsappShareUrl,
  type AiPayloadInput,
  type MedicationForAdherence,
} from "./report-utils";

/*
 * Regras puras do relatório (período, adesão a remédios, presença,
 * anonimização para a IA, texto do resumo) e a montagem dos dados com o
 * banco simulado (filtro por criança e textos decifrados).
 */

const at = (date: string, time = "00:00") => parseLocalDateTime(date, time);

// ───────────────────────── Período ─────────────────────────

describe("período do relatório", () => {
  const now = at("2026-10-07", "10:00");

  it("valida datas reais", () => {
    expect(isValidDay("2026-10-07")).toBe(true);
    expect(isValidDay("2026-02-30")).toBe(false);
    expect(isValidDay("07/10/2026")).toBe(false);
    expect(isValidDay(undefined)).toBe(false);
  });

  it("últimos N dias terminam hoje (hoje incluído)", () => {
    expect(presetRange(7, now)).toEqual({ de: "2026-10-01", ate: "2026-10-07" });
    expect(presetRange(30, now)).toEqual({ de: "2026-09-08", ate: "2026-10-07" });
    const r = rangeFromKeys("2026-10-01", "2026-10-07");
    expect(r.days).toBe(7);
    expect(r.from.toISOString()).toBe("2026-10-01T03:00:00.000Z");
    expect(r.to.toISOString()).toBe("2026-10-08T03:00:00.000Z");
  });

  it("sem datas mostra os últimos 30 dias, sem aviso", () => {
    const { range, notice } = resolveReportRange(undefined, undefined, now);
    expect(range).toMatchObject({ de: "2026-09-08", ate: "2026-10-07", days: 30 });
    expect(notice).toBeNull();
  });

  it("aceita um período válido como veio", () => {
    const { range, notice } = resolveReportRange("2026-09-01", "2026-09-30", now);
    expect(range).toMatchObject({ de: "2026-09-01", ate: "2026-09-30", days: 30 });
    expect(notice).toBeNull();
  });

  it("datas inválidas voltam para 30 dias com aviso", () => {
    const { range, notice } = resolveReportRange("2026-02-30", "2026-03-10", now);
    expect(range.days).toBe(30);
    expect(notice).toMatch(/Não entendi/);
  });

  it("troca datas invertidas, corta o futuro e limita a 1 ano", () => {
    const swapped = resolveReportRange("2026-09-30", "2026-09-01", now);
    expect(swapped.range).toMatchObject({ de: "2026-09-01", ate: "2026-09-30" });
    expect(swapped.notice).toMatch(/invertidas/);

    const future = resolveReportRange("2026-10-01", "2026-12-31", now);
    expect(future.range).toMatchObject({ de: "2026-10-01", ate: "2026-10-07", days: 7 });
    expect(future.notice).toMatch(/até hoje/);

    const notStarted = resolveReportRange("2026-11-01", "2026-11-10", now);
    expect(notStarted.range.days).toBe(30);
    expect(notStarted.notice).toMatch(/ainda não começou/);

    const long = resolveReportRange("2020-01-01", "2026-10-07", now);
    expect(long.range.days).toBe(366);
    expect(long.range.ate).toBe("2026-10-07");
    expect(long.notice).toMatch(/1 ano/);
  });

  it("usa o primeiro valor quando o parâmetro vem repetido", () => {
    const { range } = resolveReportRange(["2026-09-01", "2026-01-01"], ["2026-09-07"], now);
    expect(range).toMatchObject({ de: "2026-09-01", ate: "2026-09-07" });
  });

  it("texto do período e dias do intervalo", () => {
    const r = rangeFromKeys("2026-10-01", "2026-10-03");
    expect(periodText(r.from, parseLocalDate("2026-10-03"), r.days)).toBe("01/10/2026 a 03/10/2026 (3 dias)");
    expect(dayKeysInRange(r.from, r.to)).toEqual(["2026-10-01", "2026-10-02", "2026-10-03"]);
  });
});

// ───────────────────────── Adesão ─────────────────────────

describe("adesão a medicações", () => {
  const med = (over: Partial<MedicationForAdherence> = {}): MedicationForAdherence => ({
    id: "m1",
    times: ["08:00", "20:00"],
    active: true,
    startDate: null,
    endDate: null,
    createdAt: at("2026-09-01", "09:00"),
    ...over,
  });
  const { from, to } = rangeFromKeys("2026-10-01", "2026-10-03");
  const after = at("2026-10-05", "12:00");
  const dose = (date: string, time: string, status: string, medicationId = "m1") => ({
    medicationId,
    scheduledAt: at(date, time),
    status,
  });

  it("limpa os horários", () => {
    expect(cleanTimes(["20:00", "8:00", "08:00", "25:00", "abc"])).toEqual(["08:00", "20:00"]);
  });

  it("conta doses previstas pelos horários de cada dia", () => {
    const doses = [
      dose("2026-10-01", "08:00", "DADA"),
      dose("2026-10-01", "20:00", "DADA"),
      dose("2026-10-02", "08:00", "PULADA"),
      dose("2026-10-03", "20:00", "DADA"),
      dose("2026-10-02", "20:00", "DADA", "outro-remedio"),
    ];
    expect(medicationAdherence(med(), doses, from, to, after)).toEqual({
      expected: 6,
      given: 3,
      skipped: 1,
      unmarked: 2,
      pct: 50,
    });
  });

  it("horário que ainda não chegou só conta se já foi marcado", () => {
    const now = at("2026-10-03", "10:00");
    expect(medicationAdherence(med(), [], from, to, now).expected).toBe(5);
    const early = [dose("2026-10-03", "20:00", "DADA")];
    expect(medicationAdherence(med(), early, from, to, now)).toMatchObject({ expected: 6, given: 1 });
    // 08:00 só passa a contar 30 minutos depois
    expect(medicationAdherence(med(), [], from, to, at("2026-10-01", "08:20")).expected).toBe(0);
    expect(medicationAdherence(med(), [], from, to, at("2026-10-01", "08:31")).expected).toBe(1);
  });

  it("antes do cadastro no app só conta o que foi marcado", () => {
    const m = med({ createdAt: at("2026-10-02", "15:00") });
    const doses = [dose("2026-10-01", "08:00", "DADA")];
    expect(medicationAdherence(m, doses, from, to, after)).toMatchObject({ expected: 5, given: 1, unmarked: 4 });
  });

  it("respeita início, fim e remédio encerrado", () => {
    expect(medicationAdherence(med({ startDate: parseLocalDate("2026-10-02") }), [], from, to, after).expected).toBe(4);
    const ended = med({ active: false, endDate: parseLocalDate("2026-10-02") });
    expect(medicationAdherence(ended, [], from, to, after).expected).toBe(4);
    expect(medicationAdherence(med({ active: false }), [], from, to, after).expected).toBe(0);
    expect(medicationAdherence(med({ times: [] }), [], from, to, after).pct).toBeNull();
    expect(medicationInEffect(med({ startDate: parseLocalDate("2026-10-02") }), "2026-10-01")).toBe(false);
  });

  it("soma vários remédios", () => {
    const a = { expected: 4, given: 4, skipped: 0, unmarked: 0, pct: 100 };
    const b = { expected: 6, given: 2, skipped: 1, unmarked: 3, pct: 33 };
    expect(combineAdherence([a, b])).toEqual({ expected: 10, given: 6, skipped: 1, unmarked: 3, pct: 60 });
    expect(combineAdherence([]).pct).toBeNull();
  });
});

// ───────────────────────── Presença ─────────────────────────

describe("presença em terapias e consultas", () => {
  it("agrupa por tipo, na ordem da agenda, com datas sem anotação", () => {
    const list = attendanceByType([
      { type: "CONSULTA", status: "REALIZADA" },
      { type: "TERAPIA", status: "REALIZADA" },
      { type: "TERAPIA", status: "REALIZADA" },
      { type: "TERAPIA", status: "FALTA" },
      { type: "TERAPIA", status: "CANCELADA" },
      { type: "TERAPIA", status: null },
    ]);
    expect(list.map((t) => t.type)).toEqual(["TERAPIA", "CONSULTA"]);
    expect(list[0]).toMatchObject({ REALIZADA: 2, FALTA: 1, CANCELADA: 1, REMARCADA: 0, unmarked: 1, presencePct: 67 });
    expect(list[1]).toMatchObject({ REALIZADA: 1, presencePct: 100, label: "Consulta" });
    expect(overallPresence(list)).toEqual({ done: 3, missed: 1, pct: 75 });
  });

  it("sem realizadas nem faltas não tem porcentagem", () => {
    const [t] = attendanceByType([{ type: "EXAME", status: null }, { type: "EXAME", status: "REMARCADA" }]);
    expect(t.presencePct).toBeNull();
    expect(overallPresence([t]).pct).toBeNull();
  });
});

// ───────────────────────── Links ─────────────────────────

describe("links compartilhados", () => {
  const now = at("2026-10-07", "10:00");

  it("situação do link", () => {
    expect(shareLinkStatus({ expiresAt: at("2026-10-10"), revokedAt: null }, now)).toBe("ATIVO");
    expect(shareLinkStatus({ expiresAt: at("2026-10-01"), revokedAt: null }, now)).toBe("EXPIRADO");
    expect(shareLinkStatus({ expiresAt: at("2026-10-10"), revokedAt: at("2026-10-05") }, now)).toBe("CANCELADO");
  });

  it("aceita só tokens no formato gerado", () => {
    expect(isWellFormedToken("abcDEF123_-abcDEF123_-abcDEF123_")).toBe(true);
    expect(isWellFormedToken("curto")).toBe(false);
    expect(isWellFormedToken("../../etc/passwd/aaaaaaaaaaaaaaaaaaaa")).toBe(false);
    expect(isWellFormedToken(undefined)).toBe(false);
  });

  it("mensagem do WhatsApp leva o link e a validade, sem nome", () => {
    const url = whatsappShareUrl("https://app.exemplo.com/r/TOKEN", at("2026-10-14"));
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    const msg = decodeURIComponent(url.slice("https://wa.me/?text=".length));
    expect(msg).toContain("https://app.exemplo.com/r/TOKEN");
    expect(msg).toContain("14/10/2026");
  });
});

// ───────────────────────── Anonimização ─────────────────────────

describe("anonimização dos textos para a IA", () => {
  it("troca nome, primeiro nome e apelido da criança, sem diferenciar maiúsculas", () => {
    const scrub = makeNameScrubber({ name: "Pedro Henrique Souza", nickname: "Pedrinho" });
    const out = scrub("Pedro chorou muito. Depois o PEDRINHO dormiu e pedro henrique souza acordou bem.");
    expect(out).toBe("A criança chorou muito. Depois o a criança dormiu e a criança acordou bem.");
    expect(out.toLowerCase()).not.toMatch(/pedro|pedrinho|souza/);
    expect(scrub("A avó Souza veio")).toBe("A avó [nome] veio");
  });

  it("não mexe em pedaços de outras palavras", () => {
    const scrub = makeNameScrubber({ name: "Ana Clara" }, ["Dra. Ana Lima"]);
    expect(scrub("Comeu banana com Ana e a Clarinha")).toBe("Comeu banana com a criança e a Clarinha");
    expect(scrub("Ana Clara e Clara")).toBe("A criança e [nome]");
  });

  it("funciona com acentos e nomes compostos com hífen", () => {
    expect(makeNameScrubber({ name: "Tomé" })("tomé brincou. Tomé riu")).toBe("A criança brincou. A criança riu");
    expect(makeNameScrubber({ name: "Ana-Clara Reis" })("Ana-Clara pulou com a ana clara")).toBe(
      "A criança pulou com a a criança"
    );
    expect(makeNameScrubber({ name: "João Pedro Lima" })("João Pedro dormiu; João riu")).toBe(
      "A criança dormiu; a criança riu"
    );
  });

  it("apaga nomes da equipe e da família, mas não títulos nem partículas", () => {
    const scrub = makeNameScrubber({ name: "Maria da Silva" }, ["Dra. Beatriz Costa", "Joana Prado", "Escola Girassol"]);
    expect(scrub("A Dra. Beatriz falou com a Joana na Escola Girassol")).toBe(
      "A Dra. [nome] falou com a [nome] na [nome]"
    );
    expect(scrub("Na escola, a Maria da Silva brincou")).toBe("Na escola, a a criança brincou");
    expect(scrub("da casa para a escola")).toBe("da casa para a escola");
  });

  it("sem nomes devolve o texto igual", () => {
    expect(makeNameScrubber({ name: "  " })("texto")).toBe("texto");
  });

  it("não diferencia acentos: digitado com ou sem acento, o nome sai", () => {
    const scrub = makeNameScrubber({ name: "Antônio Araújo", nickname: "Tõe" }, ["Dra. Inês Conceição", "Joao Paulo"]);
    expect(scrub("Antonio chorou. ANTÔNIO riu e o toe dormiu")).toBe("A criança chorou. A criança riu e o a criança dormiu");
    expect(scrub("A avó Araujo veio")).toBe("A avó [nome] veio");
    expect(scrub("A Dra. Ines falou com o João Paulo e o joão")).toBe("A Dra. [nome] falou com o [nome] e o [nome]");
    // acento digitado separado (letra + sinal combinado)
    expect(scrub("Anto\u0302nio pulou")).toBe("A criança pulou");
    // não quebra palavras parecidas
    expect(scrub("antoniosa e inesperado")).toBe("antoniosa e inesperado");
    expect(makeNameScrubber({ name: "João" })("Joao, joão e JOAO")).toBe("A criança, a criança e a criança");
  });

  it("apaga nome e apelido dos irmãos e das outras crianças da família", () => {
    const scrub = makeNameScrubber(
      { name: "Pedro Henrique Souza", nickname: "Pedrinho" },
      ["Ana Souza"],
      [
        { name: "Pedro Henrique Souza", nickname: "Pedrinho" }, // a própria criança também vem na lista
        { name: "Maria Luísa Souza", nickname: "Malu" },
        { name: "Lucas Souza", nickname: "Lu" },
      ]
    );
    expect(scrub("Pedro bateu na irmã Maria depois que ela pegou o tablet")).toBe(
      "A criança bateu na irmã [nome] depois que ela pegou o tablet"
    );
    expect(scrub("Antes: o irmão Lucas pegou o tablet dele. A Malu e o Lu riram; Maria Luisa chorou")).toBe(
      "Antes: o irmão [nome] pegou o tablet dele. A [nome] e o [nome] riram; [nome] chorou"
    );
    // a criança do relatório continua sendo "a criança"
    expect(scrub("Pedrinho e Pedro Henrique")).toBe("A criança e a criança");
    expect(scrub("A mãe, Ana, ajudou")).toBe("A mãe, [nome], ajudou");
  });

  it("corta textos longos com reticências", () => {
    expect(truncateText("  um   dois\n três ", 100)).toBe("um dois três");
    const t = truncateText("x".repeat(500), 300);
    expect(t.length).toBe(300);
    expect(t.endsWith("…")).toBe(true);
  });
});

describe("texto enviado à IA", () => {
  const from = at("2026-09-08");
  const to = at("2026-10-08");
  const crisisLogs: LogLite[] = Array.from({ length: 35 }, (_, i) => ({
    type: "CRISE",
    occurredAt: new Date(from.getTime() + i * 18 * 3_600_000),
    intensity: (i % 3) + 1,
    durationMin: 10 + i,
    triggers: ["BARULHO"],
    helped: ["ABRACO"],
    location: "CASA",
  }));
  const patterns = computePatterns(
    [...crisisLogs, { type: "SONO", occurredAt: at("2026-10-01", "07:00"), sleepStart: at("2026-09-30", "21:00"), sleepEnd: at("2026-10-01", "07:00"), sleepQuality: 3 }],
    from,
    to
  );
  const input: AiPayloadInput = {
    ageYears: 6,
    diagnosisLabel: "Diagnóstico de TEA",
    supportLevelLabel: "Nível 2 de suporte",
    communicationLabel: "Fala poucas palavras",
    from,
    lastDay: at("2026-10-07"),
    days: 30,
    patterns,
    crises: crisisLogs.map((l, i) => ({
      at: l.occurredAt,
      intensity: l.intensity ?? null,
      durationMin: l.durationMin ?? null,
      location: l.location ?? null,
      triggers: l.triggers ?? [],
      helped: l.helped ?? [],
      antecedent: i === 34 ? `Lucas ouviu a sirene com a Dra. Beatriz. ${"muito barulho ".repeat(40)}` : "Lucas estava com fome",
      behavior: "gritou",
      consequence: null,
    })),
  };
  const payload = buildAiPayload(input, makeNameScrubber({ name: "Lucas Andrade", nickname: "Luquinha" }, ["Dra. Beatriz Costa"]));

  it("leva idade, situação e números, sem nomes", () => {
    expect(payload).toContain("Idade: 6 anos");
    expect(payload).toContain("Situação: Diagnóstico de TEA");
    expect(payload).toContain("Comunicação: Fala poucas palavras");
    expect(payload).toContain("Crises: 35");
    expect(payload).toContain("Barulho (35 vezes)");
    expect(payload).not.toMatch(/Lucas|Luquinha|Andrade|Beatriz/i);
    expect(payload).toContain("A criança estava com fome");
  });

  it("manda no máximo 30 crises, as mais recentes, com textos cortados", () => {
    const items = payload.split("\n").filter((l) => /^\d+\. /.test(l));
    expect(items).toHaveLength(AI_MAX_CRISES);
    // a mais recente (i = 34) vem primeiro
    expect(items[0]).toContain("44 min");
    const before = payload.split("\n").filter((l) => l.trim().startsWith("O que aconteceu antes:"));
    for (const l of before) {
      expect(l.trim().length).toBeLessThanOrEqual("O que aconteceu antes: ".length + AI_ABC_MAX_CHARS);
    }
    expect(before[0]).toContain("…");
  });

  it("não leva remédios nem nomes de contatos", () => {
    expect(payload.toLowerCase()).not.toMatch(/remédio|medica|dose/);
  });
});

// ───────────────────────── Resumo com IA: exibição ─────────────────────────

describe("texto do resumo", () => {
  const text = [
    "## Visão geral",
    "Os registros sugerem um mês",
    "mais tranquilo.",
    "",
    "**Pontos positivos**",
    "- Dormiu **melhor** nas últimas semanas",
    "- Duas conquistas",
    "  na escola",
    "",
    "### Perguntas para levar à equipe",
    "1. O que observar no sono?",
    "2) Como lidar com a espera?",
    "---",
    "Este é um resumo dos registros da família.",
  ].join("\n");

  it("separa títulos, parágrafos e listas", () => {
    expect(parseSummary(text)).toEqual([
      { kind: "heading", text: "Visão geral" },
      { kind: "paragraph", text: "Os registros sugerem um mês mais tranquilo." },
      { kind: "heading", text: "Pontos positivos" },
      { kind: "list", ordered: false, items: ["Dormiu **melhor** nas últimas semanas", "Duas conquistas na escola"] },
      { kind: "heading", text: "Perguntas para levar à equipe" },
      { kind: "list", ordered: true, items: ["O que observar no sono?", "Como lidar com a espera?"] },
      { kind: "paragraph", text: "Este é um resumo dos registros da família." },
    ]);
  });

  it("marca negrito sem HTML", () => {
    expect(inlineParts("Dormiu **melhor** hoje")).toEqual([
      { text: "Dormiu ", strong: false },
      { text: "melhor", strong: true },
      { text: " hoje", strong: false },
    ]);
    expect(inlineParts("<b>x</b>")).toEqual([{ text: "<b>x</b>", strong: false }]);
  });

  it("gera texto simples para copiar", () => {
    const plain = summaryPlainText(text);
    expect(plain).toContain("VISÃO GERAL");
    expect(plain).toContain("• Dormiu melhor nas últimas semanas");
    expect(plain).toContain("2. Como lidar com a espera?");
    expect(plain).not.toContain("**");
  });
});

// ───────────────────────── loadReportData (banco simulado) ─────────────────────────

const db = vi.hoisted(() => ({
  prisma: {
    child: { findUnique: vi.fn(), findMany: vi.fn() },
    logEntry: { findMany: vi.fn() },
    milestone: { findMany: vi.fn() },
    foodItem: { findMany: vi.fn() },
    medication: { findMany: vi.fn() },
    medicationDose: { findMany: vi.fn() },
    event: { findMany: vi.fn() },
    eventAttendance: { findMany: vi.fn() },
    question: { findMany: vi.fn() },
    shareLink: { findUnique: vi.fn(), update: vi.fn() },
    contact: { findMany: vi.fn() },
    membership: { findMany: vi.fn() },
  },
}));
vi.mock("@/lib/db", () => ({ prisma: db.prisma }));

import { encrypt, sha256 } from "./crypto";
import { findValidShareLink, loadPeopleNames, loadReportData } from "./report";

function log(over: Record<string, unknown>) {
  return {
    id: "l" + Math.random().toString(36).slice(2),
    childId: "c1",
    authorId: "u1",
    mood: null,
    intensity: null,
    durationMin: null,
    triggers: [],
    helped: [],
    location: null,
    antecedent: null,
    behavior: null,
    consequence: null,
    sleepStart: null,
    sleepEnd: null,
    wakings: null,
    sleepQuality: null,
    foodStatus: null,
    foods: [],
    healthTags: [],
    note: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...over,
  };
}

describe("loadReportData", () => {
  const { from, to } = rangeFromKeys("2026-10-01", "2026-10-07");
  const now = at("2026-10-07", "22:00");

  beforeEach(() => {
    vi.clearAllMocks();
    db.prisma.child.findUnique.mockResolvedValue({
      id: "c1",
      familyId: "f1",
      name: "Lucas Andrade",
      nickname: null,
      emoji: "🦖",
      birthDate: parseLocalDate("2020-03-15"),
      diagnosisStatus: "DIAGNOSTICADO",
      diagnosisDate: parseLocalDate("2023-05-10"),
      supportLevel: "NIVEL_2",
      communication: "POUCO_VERBAL",
      archivedAt: null,
    });
    db.prisma.logEntry.findMany.mockResolvedValue([
      log({ id: "cr1", type: "CRISE", occurredAt: at("2026-10-02", "18:00"), intensity: 3, antecedent: encrypt("barulho da obra"), behavior: encrypt("gritou"), triggers: ["BARULHO"] }),
      log({ id: "cr2", type: "CRISE", occurredAt: at("2026-10-05", "09:00"), intensity: 1, note: encrypt("passou rápido") }),
      log({ id: "n1", type: "NOTA", occurredAt: at("2026-10-03", "10:00"), note: encrypt("Recado da escola") }),
      log({ id: "h1", type: "HUMOR", occurredAt: at("2026-10-03", "12:00"), mood: 4, note: encrypt("Feliz no parque") }),
      log({ id: "s1", type: "SONO", occurredAt: at("2026-10-04", "07:00"), sleepStart: at("2026-10-03", "21:00"), sleepEnd: at("2026-10-04", "07:00"), wakings: 1, sleepQuality: 3, note: encrypt("dormiu bem") }),
      log({ id: "a1", type: "ALIMENTACAO", occurredAt: at("2026-10-04", "12:00"), foodStatus: "POUCO", foods: ["Arroz", "Feijão"] }),
      log({ id: "a2", type: "ALIMENTACAO", occurredAt: at("2026-10-05", "12:00"), foodStatus: "BEM", foods: ["arroz"] }),
      log({ id: "q1", type: "CONQUISTA", occurredAt: at("2026-10-06", "15:00"), note: encrypt("Pediu água") }),
    ]);
    db.prisma.milestone.findMany.mockResolvedValue([
      { id: "m1", childId: "c1", logId: "q1", title: "Primeira frase", area: "COMUNICACAO", achievedAt: at("2026-10-06", "15:00"), note: encrypt("Pediu água") },
    ]);
    db.prisma.foodItem.findMany.mockResolvedValue([
      { id: "f1", name: "Banana", status: "ACEITA", tries: 0 },
      { id: "f2", name: "Brócolis", status: "EM_TESTE", tries: 3 },
      { id: "f3", name: "Peixe", status: "RECUSA", tries: 1 },
    ]);
    db.prisma.medication.findMany.mockResolvedValue([
      { id: "med1", childId: "c1", name: "Remédio A", dosage: "5 mg", times: ["08:00"], prescriber: "Dra. X", active: true, startDate: null, endDate: null, createdAt: at("2026-09-01") },
      { id: "med2", childId: "c1", name: "Remédio antigo", dosage: "1 gota", times: ["08:00"], prescriber: null, active: false, startDate: null, endDate: parseLocalDate("2026-09-20"), createdAt: at("2026-08-01") },
    ]);
    db.prisma.medicationDose.findMany.mockResolvedValue([
      { medicationId: "med1", scheduledAt: at("2026-10-01", "08:00"), status: "DADA" },
      { medicationId: "med1", scheduledAt: at("2026-10-02", "08:00"), status: "DADA" },
    ]);
    db.prisma.event.findMany.mockResolvedValue([
      { id: "ev1", title: "Fono", type: "TERAPIA", startsAt: at("2026-09-01", "14:00"), durationMin: 50, allDay: false, recurrence: "WEEKLY", recurrenceUntil: null, deletedAt: null },
    ]);
    // série semanal a partir de 01/09 às 14:00 → uma data no período: 06/10
    db.prisma.eventAttendance.findMany.mockResolvedValue([]);
    db.prisma.question.findMany.mockResolvedValue([
      { id: "qq1", childId: "c1", text: encrypt("Como ajudar no sono?"), forKind: "NEUROPEDIATRA", createdAt: at("2026-10-03") },
    ]);
  });

  it("filtra tudo pela criança e decifra os textos", async () => {
    const d = await loadReportData("c1", from, to, now);
    for (const fn of [
      db.prisma.logEntry.findMany,
      db.prisma.milestone.findMany,
      db.prisma.foodItem.findMany,
      db.prisma.medication.findMany,
      db.prisma.event.findMany,
      db.prisma.question.findMany,
    ]) {
      expect(fn.mock.calls[0][0].where.childId).toBe("c1");
    }
    expect(db.prisma.medicationDose.findMany.mock.calls[0][0].where.medication).toEqual({ childId: "c1" });
    expect(db.prisma.eventAttendance.findMany.mock.calls[0][0].where.event).toEqual({ childId: "c1", deletedAt: null });

    expect(d.child).toMatchObject({
      name: "Lucas Andrade",
      callName: "Lucas",
      ageYears: 6,
      diagnosisLabel: "Diagnóstico de TEA",
      diagnosisSince: "05/2023",
      supportLevelLabel: "Nível 2 de suporte",
      communicationLabel: "Fala poucas palavras",
    });
    expect(d.days).toBe(7);
    expect(d.crisesTotal).toBe(2);
    expect(d.crises.map((c) => c.id)).toEqual(["cr2", "cr1"]);
    expect(d.crises[1]).toMatchObject({ antecedent: "barulho da obra", behavior: "gritou", consequence: null });
    expect(d.crises[0].note).toBe("passou rápido");
  });

  it("monta sono, alimentação, conquistas, perguntas e anotações", async () => {
    const d = await loadReportData("c1", from, to, now);
    expect(d.sleep).toEqual([
      expect.objectContaining({ id: "s1", day: "2026-10-04", hours: 10, wakings: 1, quality: 3, note: "dormiu bem" }),
    ]);
    expect(d.food).toMatchObject({
      logs: 2,
      status: { BEM: 1, POUCO: 1, RECUSOU: 0 },
      eaten: [
        { name: "Arroz", count: 2 },
        { name: "Feijão", count: 1 },
      ],
      accepted: ["Banana"],
      trying: [{ name: "Brócolis", tries: 3 }],
      refused: ["Peixe"],
    });
    // o registro de conquista que virou marco aparece uma vez só
    expect(d.conquests).toEqual([expect.objectContaining({ title: "Primeira frase", area: "COMUNICACAO", note: "Pediu água" })]);
    expect(d.questions).toEqual([expect.objectContaining({ text: "Como ajudar no sono?", forKind: "NEUROPEDIATRA" })]);
    // só perguntas pendentes anotadas dentro do período (o link para a escola não mostra dúvidas antigas)
    expect(db.prisma.question.findMany.mock.calls[0][0].where).toEqual({
      childId: "c1",
      answeredAt: null,
      createdAt: { gte: from, lt: to },
    });
    // anotações: nota e humor (sono e crise têm seção própria)
    expect(d.notes.map((n) => n.text)).toEqual(["Feliz no parque", "Recado da escola"]);
  });

  it("calcula adesão só dos remédios valendo no período e presença nas terapias", async () => {
    const d = await loadReportData("c1", from, to, now);
    expect(d.medications.map((m) => m.name)).toEqual(["Remédio A"]);
    expect(d.medications[0].adherence).toEqual({ expected: 7, given: 2, skipped: 0, unmarked: 5, pct: 29 });
    expect(d.adherence.pct).toBe(29);
    // série semanal a partir de 01/09 (terça): uma data no período (06/10), sem anotação
    expect(d.therapies).toEqual([expect.objectContaining({ type: "TERAPIA", unmarked: 1, REALIZADA: 0, presencePct: null })]);
  });

  it("conta faltas anotadas e lista cada uma", async () => {
    db.prisma.eventAttendance.findMany.mockResolvedValue([
      { eventId: "ev1", occurrenceAt: at("2026-10-06", "14:00"), status: "FALTA", event: { title: "Fono", type: "TERAPIA", allDay: false } },
    ]);
    const d = await loadReportData("c1", from, to, now);
    expect(d.therapies[0]).toMatchObject({ FALTA: 1, unmarked: 0, presencePct: 0 });
    expect(d.absences).toEqual([expect.objectContaining({ title: "Fono", type: "TERAPIA" })]);
  });
});

describe("loadPeopleNames", () => {
  beforeEach(() => vi.clearAllMocks());

  it("junta equipe, membros e todas as crianças da família (inclusive arquivadas)", async () => {
    db.prisma.contact.findMany.mockResolvedValue([{ name: "Dra. Beatriz Costa" }, { name: "" }]);
    db.prisma.membership.findMany.mockResolvedValue([{ user: { name: "Ana Souza" } }]);
    db.prisma.child.findMany.mockResolvedValue([
      { name: "Lucas Souza", nickname: "Luquinha" },
      { name: "Maria Souza", nickname: null },
    ]);
    const names = await loadPeopleNames("f1");
    expect(names).toEqual({
      people: ["Dra. Beatriz Costa", "Ana Souza"],
      children: [
        { name: "Lucas Souza", nickname: "Luquinha" },
        { name: "Maria Souza", nickname: null },
      ],
    });
    for (const fn of [db.prisma.contact.findMany, db.prisma.membership.findMany, db.prisma.child.findMany]) {
      expect(fn.mock.calls[0][0].where).toEqual({ familyId: "f1" });
    }
  });
});

describe("findValidShareLink", () => {
  const token = "abcDEF123_-abcDEF123_-abcDEF123_";
  const now = at("2026-10-07", "10:00");

  beforeEach(() => vi.clearAllMocks());

  it("busca pelo hash e recusa token malformado sem ir ao banco", async () => {
    expect(await findValidShareLink("nada", now)).toBeNull();
    expect(db.prisma.shareLink.findUnique).not.toHaveBeenCalled();

    db.prisma.shareLink.findUnique.mockResolvedValue({
      id: "s1",
      childId: "c1",
      expiresAt: at("2026-10-10"),
      revokedAt: null,
      child: { id: "c1", archivedAt: null },
    });
    expect(await findValidShareLink(token, now)).toMatchObject({ id: "s1" });
    expect(db.prisma.shareLink.findUnique.mock.calls[0][0].where).toEqual({ tokenHash: sha256(token) });
  });

  it("expirado, cancelado ou criança arquivada não abre", async () => {
    const base = { id: "s1", childId: "c1", expiresAt: at("2026-10-10"), revokedAt: null, child: { id: "c1", archivedAt: null } };
    db.prisma.shareLink.findUnique.mockResolvedValueOnce({ ...base, expiresAt: at("2026-10-01") });
    expect(await findValidShareLink(token, now)).toBeNull();
    db.prisma.shareLink.findUnique.mockResolvedValueOnce({ ...base, revokedAt: at("2026-10-05") });
    expect(await findValidShareLink(token, now)).toBeNull();
    db.prisma.shareLink.findUnique.mockResolvedValueOnce({ ...base, child: { id: "c1", archivedAt: at("2026-10-01") } });
    expect(await findValidShareLink(token, now)).toBeNull();
    db.prisma.shareLink.findUnique.mockResolvedValueOnce(null);
    expect(await findValidShareLink(token, now)).toBeNull();
  });
});
