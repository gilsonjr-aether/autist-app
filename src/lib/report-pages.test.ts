import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

/*
 * Telas de Relatórios e da Agenda montadas com acesso e dados de mentira:
 * quem vê o resumo com IA (só a responsável principal), para onde leva o
 * "Ativar", o que o VIEWER vê nos links e na agenda, e o formulário de
 * compromisso sem link que descarte o que foi digitado.
 */

await vi.hoisted(async () => {
  const React = await import("react");
  (globalThis as unknown as { React: typeof React }).React = React;
});

const s = vi.hoisted(() => ({
  ctx: null as unknown,
  child: { id: "c1", familyId: "f1", name: "Leonardo Souza", nickname: "Leo", archivedAt: null },
  aiOn: true,
  report: null as unknown,
  links: [] as unknown[],
  prisma: {
    auditLog: { count: vi.fn(async () => 2) },
    shareLink: { count: vi.fn(async () => 0), findMany: vi.fn(async () => [] as unknown[]) },
    logEntry: { count: vi.fn(async () => 3) },
    membership: { findMany: vi.fn(async () => []) },
  },
}));

vi.mock("@/lib/access", () => ({
  requireFamily: vi.fn(async () => s.ctx),
  requireActiveChild: vi.fn(async () => ({ ctx: s.ctx, child: s.child })),
  getChildren: vi.fn(async () => [s.child]),
}));
vi.mock("@/lib/db", () => ({ prisma: s.prisma }));
vi.mock("@/lib/ai", () => ({ isAiConfigured: () => s.aiOn }));
vi.mock("@/lib/report", () => ({ loadReportData: vi.fn(async () => s.report) }));
vi.mock("@/actions/relatorios", () => ({ generateAiSummary: vi.fn(), createShareLink: vi.fn(), revokeShareLink: vi.fn() }));
vi.mock("@/actions/agenda", () => ({ recordAttendance: vi.fn(), clearAttendance: vi.fn() }));
vi.mock("@/components/report/ai-summary", () => ({ AiSummary: () => h("p", null, "BLOCO_RESUMO_IA") }));
vi.mock("@/app/(app)/agenda/_lib/data", () => ({
  loadEventsInRange: vi.fn(async () => []),
  loadActiveSeries: vi.fn(async () => []),
  countFamilyEvents: vi.fn(async () => 0),
  loadAttendanceMap: vi.fn(async () => new Map()),
}));

import ViewReportPage from "@/app/(app)/relatorios/ver/page";
import ReportsPage from "@/app/(app)/relatorios/page";
import ShareReportPage from "@/app/(app)/relatorios/compartilhar/page";
import AgendaPage from "@/app/(app)/agenda/page";
import { EventForm } from "@/components/agenda/event-form";
import { computePatterns } from "./patterns";
import { parseLocalDateTime } from "./dates";
import type { ReportData } from "./report-utils";

type Role = "OWNER" | "EDITOR" | "VIEWER";
function setCtx(role: Role, aiConsent: boolean) {
  s.ctx = {
    user: { id: "u1", name: "Ana Souza", aiConsent },
    family: { id: "f1", name: "Família de Leo", calendarToken: "t" },
    role,
    canEdit: role !== "VIEWER",
    isOwner: role === "OWNER",
    families: [{ id: "f1", name: "Família de Leo", role }],
  };
}

function emptyReport(): ReportData {
  const from = parseLocalDateTime("2026-09-08", "00:00");
  const to = parseLocalDateTime("2026-10-08", "00:00");
  return {
    generatedAt: to,
    from,
    to,
    lastDay: parseLocalDateTime("2026-10-07", "00:00"),
    days: 30,
    child: {
      name: "Leonardo Souza",
      callName: "Leo",
      emoji: "🦖",
      ageText: null,
      ageYears: null,
      diagnosisLabel: "Diagnóstico de TEA",
      diagnosisSince: null,
      supportLevelLabel: null,
      communicationLabel: null,
    },
    patterns: computePatterns([], from, to),
    crises: [],
    crisesTotal: 0,
    sleep: [],
    food: { logs: 0, status: { BEM: 0, POUCO: 0, RECUSOU: 0 }, eaten: [], accepted: [], trying: [], refused: [] },
    health: [],
    medications: [],
    adherence: { expected: 0, given: 0, skipped: 0, unmarked: 0, pct: null },
    therapies: [],
    absences: [],
    conquests: [],
    questions: [],
    notes: [],
    notesTotal: 0,
  };
}

const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
const sp = <T,>(v: T) => Promise.resolve(v);

beforeEach(() => {
  vi.clearAllMocks();
  s.aiOn = true;
  s.report = emptyReport();
});

describe("/relatorios/ver: resumo com IA", () => {
  const render = async () => renderToStaticMarkup(await ViewReportPage({ searchParams: sp({}) }));

  it("responsável principal com consentimento vê o bloco do resumo", async () => {
    setCtx("OWNER", true);
    const html = await render();
    expect(html).toContain("BLOCO_RESUMO_IA");
    expect(s.prisma.auditLog.count).toHaveBeenCalled();
  });

  it("responsável principal sem consentimento é levada direto à tela de privacidade", async () => {
    setCtx("OWNER", false);
    const html = await render();
    expect(html).not.toContain("BLOCO_RESUMO_IA");
    expect(hrefs(html)).toContain("/seguranca/privacidade");
    expect(html).toContain("Ativar em Segurança e privacidade");
  });

  it.each(["EDITOR", "VIEWER"] as const)("%s não gera, mesmo com a opção ligada na própria conta, e vê o porquê", async (role) => {
    setCtx(role, true);
    const html = await render();
    expect(html).not.toContain("BLOCO_RESUMO_IA");
    expect(html).toContain("só a responsável principal da família pode ativar e gerar");
    expect(hrefs(html)).not.toContain("/seguranca/privacidade");
    expect(s.prisma.auditLog.count).not.toHaveBeenCalled();
  });

  it("sem a chave da IA no servidor, nada de resumo", async () => {
    setCtx("OWNER", true);
    s.aiOn = false;
    const html = await render();
    expect(html).not.toContain("Resumo com IA");
  });
});

describe("/relatorios e /relatorios/compartilhar para quem só visualiza", () => {
  it("VIEWER não é convidado a criar link", async () => {
    setCtx("VIEWER", false);
    const hub = renderToStaticMarkup(await ReportsPage());
    expect(hub).not.toContain("Crie um link seguro que expira");
    expect(hub).toContain("Veja os links que já existem");

    const share = renderToStaticMarkup(await ShareReportPage({ searchParams: sp({}) }));
    expect(share).toContain("Nenhum link ativo no momento.");
    expect(share).not.toContain("crie um link aqui");
  });

  it("quem edita continua vendo o convite e o aviso do que o link mostra", async () => {
    setCtx("EDITOR", false);
    const hub = renderToStaticMarkup(await ReportsPage());
    expect(hub).toContain("Crie um link seguro que expira");

    const share = renderToStaticMarkup(await ShareReportPage({ searchParams: sp({}) }));
    expect(share).toContain("crie um link aqui");
    expect(share).toContain("perguntas para a equipe anotadas nesse período");
  });
});

describe("/agenda", () => {
  const render = async () => renderToStaticMarkup(await AgendaPage({ searchParams: sp({}) }));

  it("VIEWER não vê “Receber lembretes no celular” (a tela de destino é bloqueada para ele)", async () => {
    setCtx("VIEWER", false);
    expect(hrefs(await render())).not.toContain("/agenda/assinar");
  });

  it("quem edita vê o atalho para assinar a agenda", async () => {
    setCtx("EDITOR", false);
    expect(hrefs(await render())).toContain("/agenda/assinar");
  });
});

describe("formulário de compromisso", () => {
  it("o atalho para cadastrar profissional abre em outra aba (não perde o que foi digitado)", () => {
    const html = renderToStaticMarkup(
      h(EventForm, {
        action: vi.fn(),
        values: {
          title: "Fono",
          type: "TERAPIA",
          childId: "c1",
          date: "2026-10-08",
          time: "14:00",
          allDay: false,
          durationMin: "50",
          location: "",
          contactId: "",
          recurrence: "NONE",
          recurrenceUntil: "",
          remindMin: "60",
          notes: "",
        },
        childOptions: [{ value: "c1", label: "Leo" }],
        contactOptions: [],
        submitLabel: "Salvar",
      })
    );
    const anchors = [...html.matchAll(/<a [^>]*>/g)].map((m) => m[0]);
    const team = anchors.filter((a) => a.includes("/saude/equipe"));
    expect(team.length).toBeGreaterThan(0);
    for (const a of team) expect(a).toContain('target="_blank"');
    expect(html).toContain("escolha depois, ao editar");
  });
});
