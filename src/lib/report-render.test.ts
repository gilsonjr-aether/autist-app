import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

await vi.hoisted(async () => {
  const React = await import("react");
  (globalThis as unknown as { React: typeof React }).React = React;
});
vi.mock("@/lib/db", () => ({ prisma: {} }));

import { ReportView } from "@/components/report/report-view";
import { SummaryText } from "@/components/report/summary-text";
import { parseLocalDate, parseLocalDateTime } from "./dates";
import { computePatterns, type LogLite } from "./patterns";
import { attendanceByType, type ReportData } from "./report-utils";

/*
 * O relatório renderiza todas as seções com dados, esconde as vazias, escapa
 * o texto digitado pela família e não tem nenhum controle de edição.
 */

const at = (d: string, t = "12:00") => parseLocalDateTime(d, t);
const from = at("2026-10-01", "00:00");
const to = at("2026-10-08", "00:00");

const logs: LogLite[] = [
  { type: "CRISE", occurredAt: at("2026-10-02", "18:00"), intensity: 3, durationMin: 20, triggers: ["BARULHO"], helped: ["ABRACO"], location: "CASA" },
  { type: "HUMOR", occurredAt: at("2026-10-03", "09:00"), mood: 4 },
  { type: "SONO", occurredAt: at("2026-10-04", "07:00"), sleepStart: at("2026-10-03", "21:00"), sleepEnd: at("2026-10-04", "07:00"), wakings: 2, sleepQuality: 1 },
  { type: "ALIMENTACAO", occurredAt: at("2026-10-04", "12:00"), foodStatus: "RECUSOU" },
  { type: "SAUDE", occurredAt: at("2026-10-05", "08:00"), healthTags: ["FEBRE"] },
  { type: "CONQUISTA", occurredAt: at("2026-10-06", "15:00") },
];

function full(): ReportData {
  return {
    generatedAt: at("2026-10-07", "20:00"),
    from,
    to,
    lastDay: at("2026-10-07", "00:00"),
    days: 7,
    child: {
      name: "Lucas <Andrade>",
      callName: "Lucas",
      emoji: "🦖",
      ageText: "6 anos e 6 meses",
      ageYears: 6,
      diagnosisLabel: "Diagnóstico de TEA",
      diagnosisSince: "05/2023",
      supportLevelLabel: "Nível 2 de suporte",
      communicationLabel: "Fala poucas palavras",
    },
    patterns: computePatterns(logs, from, to),
    crises: [
      {
        id: "cr1",
        at: at("2026-10-02", "18:00"),
        intensity: 3,
        durationMin: 20,
        location: "CASA",
        triggers: ["BARULHO"],
        helped: ["ABRACO"],
        antecedent: "obra <script>alert(1)</script>",
        behavior: "gritou",
        consequence: "acalmou no quarto",
        note: null,
      },
    ],
    crisesTotal: 1,
    sleep: [
      { id: "s1", day: "2026-10-04", start: at("2026-10-03", "21:00"), end: at("2026-10-04", "07:00"), hours: 10, wakings: 2, quality: 1, note: null },
    ],
    food: {
      logs: 1,
      status: { BEM: 0, POUCO: 0, RECUSOU: 1 },
      eaten: [{ name: "Arroz", count: 2 }],
      accepted: ["Banana"],
      trying: [{ name: "Brócolis", tries: 3 }],
      refused: ["Peixe"],
    },
    health: [{ id: "h1", at: at("2026-10-05", "08:00"), tags: ["FEBRE"], note: "38 graus" }],
    medications: [
      {
        id: "m1",
        name: "Remédio A",
        dosage: "5 mg",
        times: ["08:00", "20:00"],
        prescriber: "Dra. X",
        endedOn: null,
        adherence: { expected: 14, given: 12, skipped: 1, unmarked: 1, pct: 86 },
      },
    ],
    adherence: { expected: 14, given: 12, skipped: 1, unmarked: 1, pct: 86 },
    therapies: attendanceByType([
      { type: "TERAPIA", status: "REALIZADA" },
      { type: "TERAPIA", status: "FALTA" },
    ]),
    absences: [{ key: "ev1:x", at: at("2026-10-06", "14:00"), title: "Fono", type: "TERAPIA", allDay: false }],
    conquests: [{ key: "m:1", at: at("2026-10-06", "15:00"), title: "Primeira frase", area: "COMUNICACAO", note: "Pediu água" }],
    questions: [{ id: "q1", text: "Como ajudar no sono?", forKind: "NEUROPEDIATRA", createdAt: at("2026-09-20") }],
    notes: [{ id: "n1", at: at("2026-10-03", "10:00"), type: "NOTA", text: "Recado da escola" }],
    notesTotal: 1,
  };
}

describe("ReportView", () => {
  const html = renderToStaticMarkup(h(ReportView, { data: full() }));

  it("mostra cabeçalho e todas as seções com dados", () => {
    for (const s of [
      "Relatório de acompanhamento",
      "6 anos e 6 meses",
      "Diagnóstico de TEA (desde 05/2023)",
      "Nível 2 de suporte",
      "01/10/2026 a 07/10/2026 (7 dias)",
      "Resumo em números",
      "Crises",
      "Sono",
      "Humor por dia",
      "Alimentação",
      "Saúde",
      "Medicações em uso",
      "Terapias e consultas",
      "Conquistas e marcos",
      "Perguntas pendentes para a equipe",
      "Anotações",
      "Recado da escola",
      "Como ajudar no sono?",
      "Primeira frase",
      "Remédio A",
      "86%",
      "Presença: <strong class=\"num\">50%</strong>",
      "Fono",
      "Brócolis (3 tentativas)",
      "Arroz ×2",
      "Não é um laudo",
      "não substitui a equipe de saúde",
    ]) {
      expect(html).toContain(s);
    }
  });

  it("escapa o texto digitado", () => {
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("Lucas &lt;Andrade&gt;");
  });

  it("não tem formulários nem botões", () => {
    expect(html).not.toMatch(/<form|<button|<input/);
  });

  it("período vazio mostra explicação e esconde as seções", () => {
    const empty: ReportData = {
      ...full(),
      patterns: computePatterns([], from, to),
      crises: [],
      crisesTotal: 0,
      sleep: [],
      food: { logs: 0, status: { BEM: 0, POUCO: 0, RECUSOU: 0 }, eaten: [], accepted: [], trying: [], refused: [] },
      health: [],
      medications: [],
      therapies: [],
      absences: [],
      conquests: [],
      questions: [],
      notes: [],
      notesTotal: 0,
    };
    const out = renderToStaticMarkup(h(ReportView, { data: empty, emptyAction: h("a", { href: "/diario/novo" }, "Registrar") }));
    expect(out).toContain("Nenhum registro neste período");
    expect(out).toContain('href="/diario/novo"');
    expect(out).not.toContain("Medicações em uso");
    expect(out).not.toContain("Resumo em números");
  });

  it("idade e diagnóstico não informados", () => {
    const d = full();
    d.child = { ...d.child, ageText: null, ageYears: null, diagnosisSince: null, supportLevelLabel: null, communicationLabel: null };
    d.medications = [{ ...d.medications[0], endedOn: parseLocalDate("2026-10-03"), adherence: { expected: 0, given: 0, skipped: 0, unmarked: 0, pct: null } }];
    const out = renderToStaticMarkup(h(ReportView, { data: d }));
    expect(out).toContain("Não informada");
    expect(out).toContain("Encerrado em 03/10/2026");
    expect(out).toContain("Sem doses previstas");
  });
});

describe("SummaryText", () => {
  it("monta títulos e listas sem HTML cru", () => {
    const out = renderToStaticMarkup(h(SummaryText, { text: "## Visão geral\n- um **dois**\n<img src=x onerror=alert(1)>" }));
    expect(out).toContain("<h3");
    expect(out).toContain("<strong>dois</strong>");
    expect(out).not.toContain("<img");
    expect(out).toContain("&lt;img");
  });
});
