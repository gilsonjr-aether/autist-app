import { describe, expect, it } from "vitest";
import { parseLocalDate, parseLocalDateTime } from "./dates";
import { checklist, daysUntil, docStatus, needsAttention, sortByUrgency, statusCounts } from "./documents";

const now = parseLocalDateTime("2026-10-07", "23:30");
const day = (k: string) => parseLocalDate(k);

describe("docStatus", () => {
  it("sem validade", () => {
    expect(docStatus(null, now)).toMatchObject({ kind: "SEM_VALIDADE", label: "Sem validade", days: null });
    expect(docStatus(undefined, now).kind).toBe("SEM_VALIDADE");
  });
  it("vale até o dia da validade, inclusive", () => {
    expect(docStatus(day("2026-10-07"), now)).toMatchObject({ kind: "VENCE_EM_BREVE", label: "Vence hoje", days: 0 });
    expect(docStatus(day("2026-10-08"), now)).toMatchObject({ label: "Vence amanhã", days: 1 });
    expect(docStatus(day("2026-10-06"), now)).toMatchObject({ kind: "VENCIDO", label: "Vencido", detail: "Venceu ontem" });
  });
  it("vencido há vários dias", () => {
    expect(docStatus(day("2026-09-27"), now)).toMatchObject({ kind: "VENCIDO", days: -10, detail: "Venceu há 10 dias", tone: "neg" });
  });
  it("vence em até 30 dias", () => {
    expect(docStatus(day("2026-10-19"), now)).toMatchObject({ kind: "VENCE_EM_BREVE", label: "Vence em 12 dias", tone: "warn" });
    expect(docStatus(day("2026-11-06"), now)).toMatchObject({ kind: "VENCE_EM_BREVE", days: 30 });
  });
  it("em dia depois de 30 dias", () => {
    expect(docStatus(day("2026-11-07"), now)).toMatchObject({ kind: "EM_DIA", label: "Em dia", days: 31, detail: "Vale até 07/11/2026" });
  });
  it("usa o dia de Brasília (23:30 ainda é o mesmo dia)", () => {
    // 23:30 em Brasília já é dia seguinte em UTC
    expect(daysUntil(day("2026-10-08"), now)).toBe(1);
  });
  it("precisa de atenção = vencido ou vencendo", () => {
    expect(needsAttention(day("2026-10-01"), now)).toBe(true);
    expect(needsAttention(day("2026-10-20"), now)).toBe(true);
    expect(needsAttention(day("2027-01-01"), now)).toBe(false);
    expect(needsAttention(null, now)).toBe(false);
  });
});

describe("ordem e contagem", () => {
  const docs = [
    { title: "Sem data", expiresAt: null },
    { title: "Em dia", expiresAt: day("2027-03-01") },
    { title: "Vence logo", expiresAt: day("2026-10-10") },
    { title: "Vencido recente", expiresAt: day("2026-10-01") },
    { title: "Vencido antigo", expiresAt: day("2026-01-01") },
    { title: "Vence depois", expiresAt: day("2026-10-30") },
  ];
  it("ordena por urgência", () => {
    expect(sortByUrgency(docs, now).map((d) => d.title)).toEqual([
      "Vencido antigo",
      "Vencido recente",
      "Vence logo",
      "Vence depois",
      "Em dia",
      "Sem data",
    ]);
  });
  it("conta por situação", () => {
    expect(statusCounts(docs, now)).toEqual({ VENCIDO: 2, VENCE_EM_BREVE: 2, EM_DIA: 1, SEM_VALIDADE: 1 });
  });
});

describe("checklist", () => {
  it("marca o que existe e mostra a melhor situação do tipo", () => {
    const docs = [
      { kind: "LAUDO", title: "Laudo antigo", expiresAt: day("2025-01-01") },
      { kind: "LAUDO", title: "Laudo novo", expiresAt: null },
      { kind: "RECEITA", title: "Receita", expiresAt: day("2026-10-01") },
      { kind: "RECEITA", title: "Receita 2", expiresAt: day("2026-10-20") },
    ];
    const list = checklist(docs, now);
    const laudo = list.find((i) => i.kind === "LAUDO");
    expect(laudo?.count).toBe(2);
    expect(laudo?.status?.kind).toBe("SEM_VALIDADE");
    const receita = list.find((i) => i.kind === "RECEITA");
    expect(receita?.status?.kind).toBe("VENCE_EM_BREVE");
    const ciptea = list.find((i) => i.kind === "CIPTEA");
    expect(ciptea).toMatchObject({ count: 0, status: null });
  });
});
