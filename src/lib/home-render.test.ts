import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

/*
 * Render dos blocos da tela inicial (sem banco): textos, links e o que
 * aparece para quem edita x quem só visualiza.
 */

await vi.hoisted(async () => {
  const React = await import("react");
  (globalThis as unknown as { React: typeof React }).React = React;
});
vi.mock("@/lib/db", () => ({ prisma: {} }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), useRouter: () => ({ replace: vi.fn() }), notFound: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/actions/agenda", () => ({ recordAttendance: vi.fn(), clearAttendance: vi.fn() }));
vi.mock("@/actions/saude", () => ({ recordDose: vi.fn(), undoDose: vi.fn() }));
vi.mock("@/actions/diario", () => ({ quickMood: vi.fn() }));

import { FirstStepsCard } from "@/components/home/first-steps";
import { WeekSummary } from "@/components/home/week-summary";
import { RoutineNow } from "@/components/home/routine-now";
import { MedsToday } from "@/components/home/meds-today";
import { HomeAlerts, SavedNotice } from "@/components/home/home-alerts";
import { Shortcuts } from "@/components/home/shortcuts";
import { EmergencyBar } from "@/components/home/emergency-bar";
import { HowDidItGo, TodayAgenda } from "@/components/home/agenda-today";
import { firstSteps, type FirstStepsInput } from "./home-logic";
import { parseLocalDateTime } from "./dates";
import type { HomeDose, HomeEvent, HomeOccurrence, HomeRoutine } from "./home";

const render = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));

const none: FirstStepsInput = {
  profileFilled: false,
  hasEvent: false,
  hasLog: false,
  hasRoutine: false,
  invitedSomeone: false,
  hasRecoveryCode: false,
  totpEnabled: false,
};

describe("primeiros passos", () => {
  it("lista o que falta com link e o que foi feito riscado, com progresso", () => {
    const fs = firstSteps({ ...none, hasLog: true }, { canEdit: true, childName: "Leo" });
    const html = render(h(FirstStepsCard, { fs }));
    expect(html).toContain("Primeiros passos");
    expect(html).toContain("1 de 7");
    expect(html).toContain('role="progressbar"');
    expect(html).toContain("Completar a ficha de Leo");
    expect(html).toContain("line-through");
    expect(hrefs(html)).toEqual(["/crianca/editar", "/agenda/novo", "/rotinas", "/familia", "/seguranca", "/seguranca"]);
    // feito vai para o fim
    expect(html.indexOf("Fazer o primeiro registro")).toBeGreaterThan(html.indexOf("Ativar a verificação"));
  });
  it("não aparece quando 6 de 7 estão feitos", () => {
    const fs = firstSteps({ ...Object.fromEntries(Object.keys(none).map((k) => [k, true])), totpEnabled: false } as FirstStepsInput, {
      canEdit: true,
      childName: "Leo",
    });
    expect(render(h(FirstStepsCard, { fs }))).toBe("");
  });
});

describe("esta semana", () => {
  it("sem registros: explica e chama para o diário (só quem edita)", () => {
    const base = { logs: 0, crises: 0, previousCrises: 0, insights: [], hasLogs: false };
    const editor = render(h(WeekSummary, { ...base, canEdit: true }));
    expect(editor).toContain("resumo da semana");
    expect(hrefs(editor)).toContain("/diario/novo");
    expect(hrefs(editor)).not.toContain("/padroes");
    const viewer = render(h(WeekSummary, { ...base, canEdit: false }));
    expect(hrefs(viewer)).toEqual([]);
  });
  it("crises com variação, duas frases e link para os padrões", () => {
    const html = render(
      h(WeekSummary, {
        logs: 12,
        crises: 2,
        previousCrises: 5,
        insights: ["Frase um.", "Frase dois."],
        hasLogs: true,
        canEdit: true,
      })
    );
    expect(html).toContain("Crises nos últimos 7 dias");
    expect(html).toContain(">2<");
    expect(html).toContain("↓");
    expect(html).toContain("3 a menos que na semana anterior");
    expect(html).toContain("text-pos");
    expect(html).toContain("Frase um.");
    expect(html).toContain("Frase dois.");
    expect(html).toContain("12 registros na semana");
    expect(html).toContain("não um diagnóstico");
    expect(hrefs(html)).toContain("/padroes");
  });
});

const routine = (id: string, title: string, extra: Partial<HomeRoutine> = {}): HomeRoutine => ({
  id,
  title,
  emoji: "🌞",
  kind: "ROTINA",
  period: "MANHA",
  stepCount: 4,
  ...extra,
});

describe("rotina agora", () => {
  it("sem rotinas: convite para criar (quem edita) e nada para quem só visualiza", () => {
    const base = { childName: "Leo", period: "MANHA" as const, total: 0, routines: [] };
    const editor = render(h(RoutineNow, { ...base, canEdit: true }));
    expect(editor).toContain("Criar a primeira rotina");
    expect(hrefs(editor)).toEqual(["/rotinas"]);
    expect(render(h(RoutineNow, { ...base, canEdit: false }))).toBe("");
  });
  it("tem rotinas, mas nenhuma para agora", () => {
    const html = render(h(RoutineNow, { childName: "Leo", period: "TARDE", total: 2, routines: [], canEdit: true }));
    expect(html).toContain("Nenhuma rotina para a tarde");
    expect(html).toContain("Tarde");
  });
  it("até 3 rotinas com o botão de abrir no modo criança", () => {
    const routines = [routine("r1", "Acordar"), routine("r2", "Mochila"), routine("r3", "Dentista", { kind: "HISTORIA", stepCount: 1 }), routine("r4", "Extra")];
    const html = render(h(RoutineNow, { childName: "Leo", period: "MANHA", total: 4, routines, canEdit: false }));
    expect(hrefs(html)).toEqual(["/rotinas", "/rotina/r1", "/rotina/r2", "/rotina/r3"]);
    expect(html.match(/Abrir com Leo/g)?.length).toBe(3);
    expect(html).toContain("4 passos");
    expect(html).toContain("1 página");
    expect(html).not.toContain("Extra");
  });
});

const dose = (time: string, state: HomeDose["state"], marked = false): HomeDose => ({
  key: `m1:${time}`,
  medicationId: "m1",
  name: "Remédio X",
  dosage: "5 mg",
  time,
  state,
  marked,
});

describe("remédios de hoje", () => {
  it("resumo e botões só na dose da hora, para quem edita", () => {
    const doses = [dose("08:00", "DADA", true), dose("14:00", "AGORA"), dose("20:00", "DEPOIS")];
    const props = { childId: "c1", today: "2026-10-06", doses, recorded: 1, total: 3 };
    const editor = render(h(MedsToday, { ...props, canEdit: true }));
    expect(editor).toContain("1 de 3 registrados");
    expect(editor).toContain("Está na hora");
    expect(editor.match(/name="status"/g)?.length).toBe(2); // Dada / Não foi dada, uma vez
    expect(editor).toContain('name="time" value="14:00"');
    expect(editor).toContain('name="day" value="2026-10-06"');
    expect(hrefs(editor)).toContain("/saude");
    const viewer = render(h(MedsToday, { ...props, canEdit: false }));
    expect(viewer).not.toContain('name="status"');
    expect(viewer).toContain("1 de 3 registrados");
  });
  it("remédio em uso sem horário hoje", () => {
    const html = render(h(MedsToday, { childId: "c1", today: "2026-10-06", doses: [], recorded: 0, total: 0, canEdit: true }));
    expect(html).toContain("Nenhum horário de remédio hoje");
  });
});

describe("avisos", () => {
  it("nada a avisar", () => {
    expect(render(h(HomeAlerts, { docs: null, pendingQuestions: 0, showCheckin: false }))).toBe("");
  });
  it("documentos, perguntas e convite para cuidar de si", () => {
    const html = render(
      h(HomeAlerts, {
        docs: { expired: 1, soon: 2, first: { title: "Laudo", label: "Venceu há 3 dias" } },
        pendingQuestions: 2,
        showCheckin: true,
      })
    );
    expect(html).toContain("1 documento vencido e 2 vencendo nos próximos 30 dias");
    expect(html).toContain("Laudo: venceu há 3 dias.");
    expect(html).toContain("2 perguntas anotadas para a próxima consulta");
    expect(html).toContain("E você, como está?");
    expect(hrefs(html)).toEqual(["/saude/documentos", "/saude/perguntas", "/cuidar"]);
  });
  it("confirmação do humor rápido", () => {
    const html = render(h(SavedNotice, { saved: { id: "l1", type: "HUMOR" } }));
    expect(html).toContain("Humor registrado");
    expect(html).toContain('role="status"');
    expect(hrefs(html)).toEqual(["/diario/l1"]);
  });
});

describe("atalhos e emergência", () => {
  it("quem edita vê 6 atalhos; quem só visualiza, 2", () => {
    expect(hrefs(render(h(Shortcuts, { canEdit: true })))).toHaveLength(6);
    expect(hrefs(render(h(Shortcuts, { canEdit: false })))).toEqual(["/rotinas", "/relatorios"]);
  });
  it("telefones com link tel:", () => {
    const html = render(h(EmergencyBar));
    expect(hrefs(html)).toEqual(["tel:192", "tel:193", "tel:188"]);
    expect(html).toContain("192 SAMU");
    expect(html).toContain("193 Bombeiros");
    expect(html).toContain("188 CVV");
    expect(html).toContain("Emergência");
    // parada no fim da tela: não gruda por cima dos botões durante a rolagem
    expect(html).not.toMatch(/sticky|fixed|z-30|pointer-events/);
  });
});

const event = (id: string, title: string, type: string, extra: Partial<HomeEvent> = {}): HomeEvent => ({
  id,
  title,
  type,
  startsAt: parseLocalDateTime("2026-10-06", "09:00"),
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

const occ = (ev: HomeEvent, date: string, time: string): HomeOccurrence => {
  const start = parseLocalDateTime(date, time);
  return { event: ev, start, end: new Date(start.getTime() + 50 * 60_000), key: `${ev.id}:${start.toISOString()}` };
};

describe("agenda de hoje e Como foi?", () => {
  const now = parseLocalDateTime("2026-10-06", "12:00");
  it("vazio", () => {
    const html = render(h(TodayAgenda, { occurrences: [], attendance: new Map(), now, canEdit: true }));
    expect(html).toContain("Nada marcado para hoje");
    expect(hrefs(html)).toEqual(["/agenda", "/agenda/novo"]);
    expect(hrefs(render(h(TodayAgenda, { occurrences: [], attendance: new Map(), now, canEdit: false })))).toEqual(["/agenda"]);
  });
  it("compromissos com hora, emoji do tipo e presença", () => {
    const fono = occ(event("e1", "Fono", "TERAPIA"), "2026-10-06", "09:00");
    const escola = occ(event("e2", "Reunião na escola", "ESCOLA"), "2026-10-06", "15:00");
    const html = render(h(TodayAgenda, { occurrences: [fono, escola], attendance: new Map([[fono.key, "REALIZADA"]]), now, canEdit: true }));
    expect(html).toContain("Fono");
    expect(html).toContain("09:00");
    expect(html).toContain("🧩");
    expect(html).toContain("🏫");
    expect(html).toContain("Aconteceu");
    expect(hrefs(html)).toEqual(["/agenda", "/agenda/e1", "/agenda/e2"]);
  });
  it("Como foi? mostra até 3, com os botões de presença", () => {
    const pending = ["e1", "e2", "e3", "e4"].map((id, i) => occ(event(id, `Terapia ${i + 1}`, "TERAPIA"), "2026-10-05", "09:00"));
    const html = render(h(HowDidItGo, { pending, now }));
    expect(html).toContain("Como foi?");
    expect(html).toContain("Terapia 3");
    expect(html).not.toContain("Terapia 4");
    expect(html).toContain("Ontem");
    expect(html.match(/name="eventId"/g)?.length).toBe(3);
    expect(html).toContain("Mais 1 na agenda");
    expect(render(h(HowDidItGo, { pending: [], now }))).toBe("");
  });
});
