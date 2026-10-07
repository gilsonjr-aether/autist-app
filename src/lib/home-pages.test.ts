import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

/*
 * Telas Início e "Mais" montadas com acesso e dados de mentira: ordem dos
 * blocos, o que aparece para cada papel, troca de família e botão Sair.
 */

await vi.hoisted(async () => {
  const React = await import("react");
  (globalThis as unknown as { React: typeof React }).React = React;
});

const access = vi.hoisted(() => ({ ctx: null as unknown, child: null as unknown, home: null as unknown }));
vi.mock("@/lib/access", () => ({
  requireFamily: vi.fn(async () => access.ctx),
  getActiveChild: vi.fn(async () => access.child),
  requireActiveChild: vi.fn(async () => ({ ctx: access.ctx, child: access.child })),
}));
vi.mock("@/lib/home", () => ({ loadHomeData: vi.fn(async () => access.home) }));
vi.mock("@/lib/db", () => ({ prisma: {} }));
vi.mock("@/actions/auth", () => ({ logoutAction: vi.fn() }));
vi.mock("@/actions/context", () => ({ switchFamily: vi.fn(), switchChild: vi.fn() }));
vi.mock("@/actions/agenda", () => ({ recordAttendance: vi.fn(), clearAttendance: vi.fn() }));
vi.mock("@/actions/saude", () => ({ recordDose: vi.fn(), undoDose: vi.fn() }));
vi.mock("@/actions/diario", () => ({ quickMood: vi.fn() }));

import MorePage from "@/app/(app)/mais/page";
import HomePage from "@/app/(app)/page";
import { firstSteps, type FirstStepsInput } from "./home-logic";
import { loadHomeData } from "@/lib/home";
import { parseLocalDateTime } from "./dates";

type Role = "OWNER" | "EDITOR" | "VIEWER";
function setCtx(role: Role, families: { id: string; name: string; role: Role }[] = [{ id: "f1", name: "Família de Leo", role }], totpEnabled = false) {
  access.ctx = {
    user: { id: "u1", name: "Ana Souza", totpEnabled },
    family: { id: "f1", name: "Família de Leo", calendarToken: "t" },
    role,
    canEdit: role !== "VIEWER",
    isOwner: role === "OWNER",
    families,
  };
  access.child = { id: "c1", name: "Leonardo", nickname: "Leo" };
}

const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
const renderPage = async () => renderToStaticMarkup(await MorePage());

describe("/mais", () => {
  it("responsável: família, papel, todas as áreas, sair e rodapé", async () => {
    setCtx("OWNER");
    const html = await renderPage();
    expect(html).toContain("Família de Leo");
    expect(html).toContain("Responsável principal");
    for (const t of ["Criança", "Saúde", "Diário", "Relatórios", "Direitos e informação", "Você", "Família", "Conta"]) {
      expect(html).toContain(`>${t}</h2>`);
    }
    const links = hrefs(html);
    for (const r of ["/crianca", "/crianca/cartao", "/crianca/nova", "/saude/perguntas", "/padroes", "/relatorios/compartilhar", "/sinais", "/cuidar/respirar", "/familia", "/agenda/assinar", "/seguranca", "/privacidade", "/termos"]) {
      expect(links, r).toContain(r);
    }
    expect(html).toContain("Tudo sobre Leo num lugar só");
    expect(html).toContain("Sair");
    expect(html).toContain("Caminho Azul · versão de teste (V1)");
    expect(html).toContain("O app não substitui a equipe de saúde.");
    expect(html).not.toContain('name="familyId"'); // uma família só: sem seletor
  });

  it("quem só visualiza não vê criar/compartilhar", async () => {
    setCtx("VIEWER", undefined, true);
    const html = await renderPage();
    expect(html).toContain("Só visualiza");
    const links = hrefs(html);
    expect(links).not.toContain("/crianca/nova");
    expect(links).not.toContain("/relatorios/compartilhar");
    expect(links).not.toContain("/agenda/assinar");
    expect(html).toContain("Verificação em duas etapas ativada");
  });

  it("mais de uma família: mostra o seletor com a atual marcada", async () => {
    setCtx("EDITOR", [
      { id: "f1", name: "Família de Leo", role: "EDITOR" },
      { id: "f2", name: "Família da Bia", role: "VIEWER" },
    ]);
    const html = await renderPage();
    expect(html).toContain("Suas famílias");
    expect(html).toContain("Aberta agora");
    expect(html).toContain('name="familyId" value="f2"');
    expect(html).not.toContain('name="familyId" value="f1"');
    expect(html).toContain("Trocar para Família da Bia");
    expect(html).toContain("Pode registrar e editar");
    expect(html).toContain("Só visualiza");
  });
});

describe("/ (Início)", () => {
  const none: FirstStepsInput = {
    profileFilled: false,
    hasEvent: false,
    hasLog: false,
    hasRoutine: false,
    invitedSomeone: false,
    hasRecoveryCode: false,
    totpEnabled: false,
  };
  const now = parseLocalDateTime("2026-10-06", "08:30");

  function setHome(canEdit: boolean, steps: Partial<FirstStepsInput> = {}, extra: Record<string, unknown> = {}) {
    access.home = {
      now,
      today: "2026-10-06",
      childName: "Leo",
      todayOccurrences: [],
      attendance: new Map(),
      pending: [],
      meds: null,
      routines: { period: "MANHA", total: 0, forNow: [] },
      week: { logs: 0, crises: 0, previousCrises: 0, achievements: 0, insights: [], hasLogs: false },
      alerts: { docs: null, pendingQuestions: 0, showCheckin: false },
      firstSteps: firstSteps({ ...none, ...steps }, { canEdit, childName: "Leo" }),
      saved: null,
      ...extra,
    };
  }
  const renderHome = async (salvo?: string) =>
    renderToStaticMarkup(await HomePage({ searchParams: Promise.resolve(salvo ? { salvo } : {}) }));

  it("conta nova (quem edita): saudação, humor rápido, primeiros passos no topo e emergência", async () => {
    setCtx("OWNER");
    setHome(true);
    const html = await renderHome();
    expect(html).toContain("Bom dia, Ana");
    expect(html).toContain("Terça-feira, 6 de outubro");
    expect(html).toContain("Como está Leo agora?");
    expect(html).toContain('name="voltar" value="/"');
    expect(html).toContain("Nada marcado para hoje");
    expect(html).toContain("Criar a primeira rotina");
    expect(html.indexOf("Primeiros passos")).toBeLessThan(html.indexOf("Registrar e abrir"));
    expect(html).not.toContain("Remédios de hoje"); // sem medicação, sem bloco
    expect(html).toContain("tel:192");
    expect(html).toContain("não substitui a equipe de saúde");
  });

  it("com o básico feito, primeiros passos vão para o fim", async () => {
    setCtx("EDITOR");
    setHome(true, { profileFilled: true, hasEvent: true, hasLog: true });
    const html = await renderHome();
    expect(html.indexOf("Primeiros passos")).toBeGreaterThan(html.indexOf("Esta semana"));
  });

  it("quem só visualiza: sem humor rápido, sem atalhos de registro, sem convite de rotina", async () => {
    setCtx("VIEWER");
    setHome(false);
    const html = await renderHome();
    expect(html).not.toContain("Como está Leo agora?");
    expect(html).not.toContain("tipo=CRISE");
    expect(html).not.toContain("Criar a primeira rotina");
    expect(html).not.toContain("/agenda/novo");
    expect(html).toContain("/relatorios");
  });

  it("?salvo mostra a confirmação do humor e é validado antes de ir ao banco", async () => {
    setCtx("OWNER");
    setHome(true, {}, { saved: { id: "l1", type: "HUMOR" } });
    const html = await renderHome("l1");
    expect(html).toContain("Humor registrado");
    const calls = vi.mocked(loadHomeData).mock.calls;
    expect(calls[calls.length - 1][2]).toEqual({ savedId: "l1" });
    await renderHome("../../x");
    expect(calls[calls.length - 1][2]).toEqual({ savedId: null });
  });
});
