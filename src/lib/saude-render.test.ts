import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

/*
 * Render dos formulários e componentes de Criança/Saúde (sem banco):
 * confere que montam sem erro, com os nomes de campo que as actions leem.
 */

await vi.hoisted(async () => {
  const React = await import("react");
  (globalThis as unknown as { React: typeof React }).React = React;
});
vi.mock("@/lib/db", () => ({ prisma: {} }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), useRouter: () => ({ replace: vi.fn() }), notFound: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { ChildForm, EMPTY_CHILD_VALUES } from "@/components/crianca/child-form";
import { CardSectionPicker } from "@/components/crianca/card-section-picker";
import { ArchivedChildren } from "@/components/crianca/archived-children";
import { MedicationForm } from "@/components/saude/medication-form";
import { DocumentForm } from "@/components/saude/document-form";
import { ContactForm } from "@/components/saude/contact-form";
import { DoseButtons, SlotStateChip, UndoDoseButton } from "@/components/saude/dose-buttons";
import { DocStatusChip } from "@/components/saude/doc-status-chip";
import { AnswerForm, NewQuestionForm } from "@/components/saude/question-forms";
import { createChild, updateChild } from "@/actions/crianca";
import { docStatus } from "./documents";
import { parseLocalDate } from "./dates";

const names = (html: string) => [...html.matchAll(/name="([^"]+)"/g)].map((m) => m[1]);

describe("criança", () => {
  it("ficha (edição) tem todos os campos e o id da criança", () => {
    const html = renderToStaticMarkup(
      h(ChildForm, { mode: "edit", action: updateChild, childId: "c1", values: { ...EMPTY_CHILD_VALUES, name: "Theo", likes: "trens" } })
    );
    const n = new Set(names(html));
    for (const f of ["childId", "name", "nickname", "birthDate", "emoji", "color", "diagnosisStatus", "diagnosisDate", "supportLevel", "communication", "school", "schoolGrade", "likes", "dislikes", "sensory", "calming", "communicationTips", "allergies", "healthNotes", "healthPlan"]) {
      expect(n.has(f), f).toBe(true);
    }
    expect(html).toContain("trens");
    expect(html).toContain('id="f-likes"');
    expect(html).toContain("Salvar ficha");
  });

  it("cadastro recolhe a ficha e não manda childId", () => {
    const html = renderToStaticMarkup(h(ChildForm, { mode: "create", action: createChild, values: EMPTY_CHILD_VALUES }));
    expect(html).toContain("<details");
    expect(names(html)).not.toContain("childId");
    expect(html).toContain("Cadastrar criança");
  });

  it("escolha das seções e crianças arquivadas", () => {
    const html = renderToStaticMarkup(h(CardSectionPicker, { hidden: ["alergias"], empty: ["sensorial"] }));
    expect(html).toContain("Alergias");
    expect(html).toContain("(vazio)");
    const archived = renderToStaticMarkup(
      h(ArchivedChildren, { items: [{ id: "c2", name: "Lia", nickname: null, emoji: "🦄", color: "#7a5ab8", archivedAt: new Date() }] })
    );
    expect(archived).toContain("Restaurar");
    expect(renderToStaticMarkup(h(ArchivedChildren, { items: [] }))).toBe("");
  });
});

describe("saúde", () => {
  it("formulário de remédio com horários", () => {
    const html = renderToStaticMarkup(
      h(MedicationForm, {
        childId: "c1",
        values: { id: "m1", name: "X", dosage: "5 mg", times: ["08:00", "20:00"], prescriber: "", startDate: "", endDate: "", notes: "", active: true },
      })
    );
    expect(names(html).filter((n) => n === "times[]")).toHaveLength(2);
    expect(html).toContain("O app não indica, ajusta nem suspende remédios.");
  });

  it("documento, contato e perguntas", () => {
    const doc = renderToStaticMarkup(
      h(DocumentForm, { childId: "c1", values: { kind: "CIPTEA", title: "", issuer: "", issuedAt: "", expiresAt: "", location: "", notes: "" } })
    );
    expect(new Set(names(doc))).toEqual(new Set(["childId", "kind", "title", "issuer", "issuedAt", "expiresAt", "location", "notes"]));

    const one = renderToStaticMarkup(
      h(ContactForm, {
        childOptions: [{ id: "c1", label: "Theo" }],
        values: { name: "", kind: "FONO", childId: "", phone: "", email: "", address: "", notes: "", isEmergency: true },
      })
    );
    expect(one).not.toContain("<select id=\"ct-child\"");
    expect(one).toContain('value="familia"');
    const two = renderToStaticMarkup(
      h(ContactForm, {
        childOptions: [
          { id: "c1", label: "Theo" },
          { id: "c2", label: "Lia" },
        ],
        values: { name: "", kind: "FONO", childId: "c2", phone: "", email: "", address: "", notes: "", isEmergency: false },
      })
    );
    expect(two).toContain('id="ct-child"');

    const q = renderToStaticMarkup(h(NewQuestionForm, { childId: "c1" }));
    expect(names(q)).toEqual(expect.arrayContaining(["childId", "text", "forKind"]));
    const a = renderToStaticMarkup(h(AnswerForm, { childId: "c1", id: "q1" }));
    expect(names(a)).toEqual(expect.arrayContaining(["childId", "id", "answer"]));
  });

  it("botões de dose e etiquetas", () => {
    const slot = { childId: "c1", medicationId: "m1", day: "2026-10-07", time: "08:00" };
    const html = renderToStaticMarkup(h(DoseButtons, { slot, label: "Dose" }));
    expect(html).toContain('value="DADA"');
    expect(html).toContain('value="PULADA"');
    expect(renderToStaticMarkup(h(UndoDoseButton, { slot, label: "Desfazer" }))).toContain("Desfazer");
    expect(renderToStaticMarkup(h(SlotStateChip, { state: "ATRASADA" }))).toContain("Ainda não marcada");
    const chip = renderToStaticMarkup(h(DocStatusChip, { status: docStatus(parseLocalDate("2020-01-01")) }));
    expect(chip).toContain("Vencido");
  });
});
