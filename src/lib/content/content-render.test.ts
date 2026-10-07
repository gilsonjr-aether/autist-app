import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

await vi.hoisted(async () => {
  const React = await import("react");
  (globalThis as unknown as { React: typeof React }).React = React;
});
vi.mock("@/lib/db", () => ({ prisma: {} }));
vi.mock("@/actions/direitos", () => ({ saveRightProgress: vi.fn() }));

import { ContentBlocks } from "@/components/content/content-blocks";
import { SourcesList } from "@/components/content/sources-list";
import { LetterEditor } from "@/components/content/letter-editor";
import { SignsChecklist } from "@/components/content/signs-checklist";
import { RightProgressForm } from "@/components/content/right-progress-form";
import { RightStatusChip } from "@/components/content/right-status-chip";
import { EvaluationSteps } from "@/components/content/evaluation-steps";
import { LegalNotice } from "@/components/content/legal-notice";
import { letterDataFor, missingForLetter } from "@/app/(app)/direitos/_lib/data";
import { encrypt } from "@/lib/crypto";
import { getLetter } from "./letters";
import { SIGNS_GUIDANCE, getSignBand } from "./signs";
import type { ChildRow, FamilyContext } from "@/lib/access";

/** A <input> com esse value está marcada? (a ordem dos atributos varia) */
function checkedValue(html: string, value: string): boolean {
  const tag = html.match(new RegExp(`<input[^>]*value="${value}"[^>]*>`))?.[0] ?? "";
  return tag.includes('checked=""');
}

describe("blocos de artigo", () => {
  it("vira HTML seguro: texto escapado, links internos, sem HTML cru", () => {
    const html = renderToStaticMarkup(
      h(ContentBlocks, {
        blocks: [
          { type: "h2", text: "Título <script>alert(1)</script>" },
          { type: "p", text: "Parágrafo com <b>tag</b>" },
          { type: "ul", items: ["um", "dois"] },
          { type: "tip", text: "Dica boa" },
          { type: "tip", title: "Lembre-se", text: "Você não está sozinha" },
          { type: "cta", href: "/rotinas", label: "Montar rotina" },
        ],
      })
    );
    expect(html).toContain("<h2>Título &lt;script&gt;alert(1)&lt;/script&gt;</h2>");
    expect(html).toContain("Parágrafo com &lt;b&gt;tag&lt;/b&gt;");
    expect(html).not.toContain("<script>");
    expect(html).toContain("<li>um</li><li>dois</li>");
    expect(html).toContain("Dica:</strong> Dica boa");
    expect(html).toContain("Lembre-se:</strong> Você não está sozinha");
    expect(html).toContain('href="/rotinas"');
    expect(html).toContain("Montar rotina");
  });

  it("fontes abrem em outra aba com rel seguro e mostram o aviso", () => {
    const html = renderToStaticMarkup(
      h(SourcesList, { sources: [{ label: "Lei X (Planalto)", url: "https://www.planalto.gov.br/x" }], note: "Revisado em outubro" })
    );
    expect(html).toContain('href="https://www.planalto.gov.br/x"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("(abre em outra aba)");
    expect(html).toContain("Revisado em outubro");
  });
});

describe("modelo de documento", () => {
  it("textarea editável com o texto, Copiar, Imprimir e cópia só para impressão", () => {
    const html = renderToStaticMarkup(h(LetterEditor, { initialText: "Linha 1\nEu, Ana <mãe>" }));
    expect(html).toMatch(/<textarea[^>]*>Linha 1\nEu, Ana &lt;mãe&gt;<\/textarea>/);
    expect(html).toContain("Copiar");
    expect(html).toContain("Imprimir");
    expect(html).toContain("não fica salvo no app");
    expect(html).toContain('class="print-only"');
    expect(html).not.toContain("Voltar ao texto original"); // só aparece depois de editar
  });
});

describe("lista de sinais", () => {
  it("pré-seleciona a faixa, mostra o item de regressão e a orientação, sem pontuação", () => {
    const html = renderToStaticMarkup(
      h(SignsChecklist, { defaultBand: "18-24m", bandHint: "Mostrando a faixa de Leo (1 ano e 8 meses).", childName: "Leo", todayLabel: "07/10/2026" })
    );
    expect(checkedValue(html, "18-24m")).toBe(true);
    expect(checkedValue(html, "6-12m")).toBe(false);
    expect(html).toContain("Sinais por volta de 18 a 24 meses");
    for (const s of getSignBand("18-24m").signs) expect(html).toContain(s.text);
    expect(html).toContain("Perda de fala ou de habilidades em qualquer idade → procure o pediatra logo.");
    expect(html).toContain(SIGNS_GUIDANCE);
    expect(html).toContain("Mostrando a faixa de Leo");
    expect(html).toContain("Imprimir a lista");
    expect(html).toContain("Criança: Leo · Data: 07/10/2026");
    expect(html).not.toMatch(/pontos|pontuação|risco/i);
  });
});

describe("acompanhamento do direito", () => {
  it("formulário com criança, direito, situação atual, protocolo e anotações", () => {
    const html = renderToStaticMarkup(
      h(RightProgressForm, {
        childId: "c1",
        childName: "Leo",
        rightKey: "ciptea",
        initial: { status: "EM_ANDAMENTO", protocol: "123", notes: "Ligar dia 10" },
      })
    );
    expect(html).toContain('name="childId" value="c1"');
    expect(html).toContain('name="rightKey" value="ciptea"');
    expect(checkedValue(html, "EM_ANDAMENTO")).toBe(true);
    expect(checkedValue(html, "NAO_INICIADO")).toBe(false);
    expect(html).toContain('value="123"');
    expect(html).toContain(">Ligar dia 10</textarea>");
    expect(html).toContain("Como está o pedido de Leo?");
    expect(html).toContain("criptografia");
  });

  it("sem acompanhamento começa em “Não iniciado”", () => {
    const html = renderToStaticMarkup(h(RightProgressForm, { childId: "c1", childName: "Leo", rightKey: "ciptea", initial: null }));
    expect(checkedValue(html, "NAO_INICIADO")).toBe(true);
  });

  it("etiqueta de situação", () => {
    expect(renderToStaticMarkup(h(RightStatusChip, { status: "CONCLUIDO" }))).toContain("Conseguimos");
    expect(renderToStaticMarkup(h(RightStatusChip, { status: "QUALQUER" }))).toContain("Não iniciado");
  });

  it("aviso da Defensoria explica que é gratuita", () => {
    expect(renderToStaticMarkup(h(LegalNotice, {}))).toContain("atende de graça quem não pode pagar advogado");
    expect(renderToStaticMarkup(h(LegalNotice, { compact: true }))).toContain("não substitui a orientação da Defensoria Pública");
  });
});

describe("próximos passos da avaliação", () => {
  it("quem edita vê atalhos do diário e da agenda; quem só lê, não", () => {
    const editor = renderToStaticMarkup(h(EvaluationSteps, { canEdit: true, highlight: true }));
    expect(editor).toContain('href="/diario/novo"');
    expect(editor).toContain('href="/agenda/novo"');
    expect(editor).toContain('href="/direitos/terapias-sus"');
    expect(editor).toContain("Você não precisa ter certeza de nada");
    const viewer = renderToStaticMarkup(h(EvaluationSteps, { canEdit: false }));
    expect(viewer).not.toContain('href="/diario/novo"');
    expect(viewer).not.toContain('href="/agenda/novo"');
    expect(viewer).toContain('href="/saude/perguntas"');
  });
});

describe("dados dos modelos", () => {
  const ctx = (canEdit: boolean) => ({ user: { name: "Ana Souza" }, canEdit }) as unknown as FamilyContext;
  const child = {
    id: "c1",
    name: "Leonardo Souza",
    nickname: "Leo",
    birthDate: new Date("2020-03-10T03:00:00Z"),
    school: "EM Monteiro Lobato",
    schoolGrade: null,
    diagnosisStatus: "DIAGNOSTICADO",
    communication: "POUCO_VERBAL",
    healthPlan: encrypt("Plano Bom 999"),
    likes: encrypt("Trens"),
    dislikes: null,
    sensory: null,
    calming: encrypt("Abafador"),
    communicationTips: null,
    allergies: null,
  } as unknown as ChildRow;
  const now = new Date("2026-10-07T15:00:00Z");

  it("decifra só o que o modelo usa", () => {
    const plan = letterDataFor(ctx(true), child, getLetter("requerimento-plano-terapias")!, now);
    expect(plan.healthPlan).toBe("Plano Bom 999");
    expect(plan.likes).toBeNull();
    expect(plan.calming).toBeNull();
    expect(plan.childShortName).toBe("Leo");
    expect(plan.birthDate).toBe("10/03/2020");
    expect(plan.age).toBe("6 anos e 6 meses");
    expect(plan.parentName).toBe("Ana Souza");
    expect(plan.todayLong).toBe("7 de outubro de 2026");

    const intro = letterDataFor(ctx(true), child, getLetter("carta-apresentacao-escola")!, now);
    expect(intro.healthPlan).toBeNull();
    expect(intro.likes).toBe("Trens");
    expect(intro.calming).toBe("Abafador");
    expect(intro.communication).toBe("Fala poucas palavras");
  });

  it("quem só visualiza recebe o modelo em branco", () => {
    const d = letterDataFor(ctx(false), child, getLetter("carta-apresentacao-escola")!, now);
    expect(d.childName).toBeNull();
    expect(d.likes).toBeNull();
    expect(d.parentName).toBe("");
  });

  it("sem criança: só o nome de quem assina", () => {
    const d = letterDataFor(ctx(true), null, getLetter("escola-pei-apoio")!, now);
    expect(d.childName).toBeNull();
    expect(d.parentName).toBe("Ana Souza");
  });

  it("aponta o que falta na ficha para completar o modelo", () => {
    const school = letterDataFor(ctx(true), child, getLetter("escola-pei-apoio")!, now);
    expect(missingForLetter(getLetter("escola-pei-apoio")!, school)).toEqual(["turma ou ano"]);
    const intro = letterDataFor(ctx(true), child, getLetter("carta-apresentacao-escola")!, now);
    expect(missingForLetter(getLetter("carta-apresentacao-escola")!, intro)).toEqual(["turma ou ano", "o que incomoda"]);
    const plan = letterDataFor(ctx(true), child, getLetter("requerimento-plano-terapias")!, now);
    expect(missingForLetter(getLetter("requerimento-plano-terapias")!, plan)).toEqual([]);
  });
});
