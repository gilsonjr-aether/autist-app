import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

await vi.hoisted(async () => {
  const React = await import("react");
  (globalThis as unknown as { React: typeof React }).React = React;
});
vi.mock("@/lib/db", () => ({ prisma: {} }));
vi.mock("@/actions/rotinas", () => ({
  saveRoutine: vi.fn(),
  createFromTemplate: vi.fn(),
  duplicateRoutine: vi.fn(),
  deleteRoutine: vi.fn(),
  recordRoutineRun: vi.fn(async () => ({ saved: true })),
}));

import { RoutineForm } from "@/components/rotinas/routine-form";
import { KidPlayer, type KidStep } from "@/components/rotinas/kid-player";
import { RoutineCard } from "@/components/rotinas/routine-card";
import { TemplateGallery } from "@/components/rotinas/template-gallery";
import { ROUTINE_TEMPLATES } from "./routine-templates";

const steps: KidStep[] = [
  { id: "s1", emoji: "🪥", text: "Escovar os dentes", minutes: 2 },
  { id: "s2", emoji: "🛏️", text: "Deitar <b>agora</b>", minutes: null },
];

describe("formulário de rotina", () => {
  it("rotina passo a passo: campos, JSON dos passos e tempo", () => {
    const html = renderToStaticMarkup(
      h(RoutineForm, {
        childId: "c1",
        childName: "Leo",
        initial: { title: "", kind: "ROTINA", period: "MANHA", emoji: "🌞", steps: [{ emoji: "⭐", text: "Acordar", minutes: 5 }] },
      })
    );
    expect(html).toContain('name="childId" value="c1"');
    expect(html).toContain('name="emoji" value="🌞"');
    expect(html).toContain("Tempo (opcional)");
    expect(html).toContain("Adicionar passo");
    expect(html).toContain("Salvar rotina");
    // o JSON vai escapado no atributo value
    expect(html).toContain("&quot;text&quot;:&quot;Acordar&quot;");
    expect(html).toContain("&quot;minutes&quot;:&quot;5&quot;");
  });

  it("Primeiro/Depois: 2 cartões rotulados, sem adicionar nem tempo", () => {
    const html = renderToStaticMarkup(
      h(RoutineForm, {
        routineId: "r1",
        childName: "Leo",
        initial: {
          title: "Lição, depois tablet",
          kind: "PRIMEIRO_DEPOIS",
          period: "TARDE",
          emoji: "✏️",
          steps: [
            { emoji: "✏️", text: "Lição", minutes: null },
            { emoji: "📱", text: "Tablet", minutes: null },
          ],
        },
      })
    );
    expect(html).toContain('name="id" value="r1"');
    expect(html).not.toContain('name="childId"');
    expect(html).toContain(">Primeiro<");
    expect(html).toContain(">Depois<");
    expect(html).not.toContain("Adicionar");
    expect(html).not.toContain("Tempo (opcional)");
    expect(html).toContain("Salvar alterações");
  });

  it("história: fala em páginas", () => {
    const html = renderToStaticMarkup(
      h(RoutineForm, {
        childId: "c1",
        childName: "Leo",
        initial: { title: "", kind: "HISTORIA", period: "QUALQUER", emoji: "📖", steps: [{ emoji: "🦷", text: "", minutes: null }] },
      })
    );
    expect(html).toContain("Páginas da história");
    expect(html).toContain("Adicionar página");
  });
});

describe("modo criança", () => {
  it("rotina: passo atual grande, progresso, temporizador e botão Feito", () => {
    const html = renderToStaticMarkup(
      h(KidPlayer, {
        routineId: "r1",
        title: "Hora de dormir",
        emoji: "🌙",
        kind: "ROTINA",
        steps,
        childName: "Leo",
        canRecord: true,
        exitHref: "/rotinas",
      })
    );
    expect(html).toContain("Feito! ✓");
    expect(html).toContain("Escovar os dentes");
    expect(html).toContain('href="/rotinas"');
    expect(html).toContain("Pausar");
    expect(html).toContain("2:00");
    expect(html).toContain('aria-current="step"');
    // texto do passo é escapado
    expect(html).toContain("Deitar &lt;b&gt;agora&lt;/b&gt;");
  });

  it("história: página 1 de N, Anterior/Próximo", () => {
    const html = renderToStaticMarkup(
      h(KidPlayer, {
        routineId: "r1",
        title: "Dentista",
        emoji: "🦷",
        kind: "HISTORIA",
        steps,
        childName: "Leo",
        canRecord: false,
        exitHref: "/rotinas",
      })
    );
    expect(html).toContain("1 de 2");
    expect(html).toContain("Anterior");
    expect(html).toContain("Próximo");
    expect(html).not.toContain("Pausar"); // história não tem temporizador
  });

  it("Primeiro/Depois: dois cartões lado a lado", () => {
    const html = renderToStaticMarkup(
      h(KidPlayer, {
        routineId: "r1",
        title: "Lição, depois tablet",
        emoji: "✏️",
        kind: "PRIMEIRO_DEPOIS",
        steps,
        childName: "Leo",
        canRecord: true,
        exitHref: "/rotinas",
      })
    );
    expect(html).toContain(">Primeiro<");
    expect(html).toContain(">Depois<");
    expect(html).toContain('aria-pressed="false"');
  });

  it("rotina sem passos mostra aviso", () => {
    const html = renderToStaticMarkup(
      h(KidPlayer, { routineId: "r1", title: "X", emoji: "⭐", kind: "ROTINA", steps: [], childName: "Leo", canRecord: true, exitHref: "/rotinas" })
    );
    expect(html).toContain("ainda não tem passos");
  });
});

describe("lista", () => {
  it("cartão de rotina: abrir com a criança, editar e conclusões", () => {
    const routine = {
      id: "r1",
      title: "Rotina da manhã",
      kind: "ROTINA",
      period: "MANHA",
      emoji: "🌅",
      stepCount: 8,
      previewEmojis: ["⏰", "🚽"],
      recentRuns: 3,
    };
    const editor = renderToStaticMarkup(h(RoutineCard, { routine, canEdit: true }));
    expect(editor).toContain('href="/rotina/r1"');
    expect(editor).toContain("Abrir com a criança");
    expect(editor).toContain("Editar");
    expect(editor).toContain("8 passos");
    expect(editor).toContain("Concluída 3 vezes nos últimos 7 dias");
    expect(editor).toContain("+6");
    const viewer = renderToStaticMarkup(h(RoutineCard, { routine, canEdit: false }));
    expect(viewer).not.toContain("Editar");
    expect(viewer).toContain("Ver");
  });

  it("galeria mostra todos os modelos com o botão de usar", () => {
    const html = renderToStaticMarkup(h(TemplateGallery, { childId: "c1", childName: "Leo", expanded: true }));
    for (const t of ROUTINE_TEMPLATES) expect(html).toContain(`value="${t.key}"`);
    expect(html.match(/Usar este modelo/g)?.length).toBe(ROUTINE_TEMPLATES.length);
  });
});
