import { describe, expect, it } from "vitest";
import { parseForm } from "@/lib/forms";
import { isEmptyProgress, progressSavedMessage, rightProgressSchema } from "./progress-form";

function fd(entries: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.append(k, v);
  return f;
}

describe("formulário de acompanhamento de direito", () => {
  it("aceita os dados completos e limpa espaços", () => {
    const p = parseForm(
      rightProgressSchema,
      fd({ childId: "c1", rightKey: "bpc-loas", status: "EM_ANDAMENTO", protocol: "  123  ", notes: " Perícia dia 10 " })
    );
    expect(p).toEqual({
      ok: true,
      data: { childId: "c1", rightKey: "bpc-loas", status: "EM_ANDAMENTO", protocol: "123", notes: "Perícia dia 10" },
    });
  });

  it("campos opcionais vazios viram undefined", () => {
    const p = parseForm(rightProgressSchema, fd({ childId: "c1", rightKey: "ciptea", status: "CONCLUIDO", protocol: "", notes: "  " }));
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.data.protocol).toBeUndefined();
      expect(p.data.notes).toBeUndefined();
    }
  });

  it("recusa direito inexistente, status inválido e falta de criança", () => {
    expect(parseForm(rightProgressSchema, fd({ childId: "c1", rightKey: "inventado", status: "CONCLUIDO" }))).toEqual({
      ok: false,
      error: "Direito não encontrado.",
    });
    expect(parseForm(rightProgressSchema, fd({ childId: "c1", rightKey: "ciptea", status: "APROVADO" }))).toEqual({
      ok: false,
      error: "Escolha a situação do pedido.",
    });
    expect(parseForm(rightProgressSchema, fd({ childId: "c1", rightKey: "ciptea" }))).toEqual({
      ok: false,
      error: "Escolha a situação do pedido.",
    });
    expect(parseForm(rightProgressSchema, fd({ rightKey: "ciptea", status: "CONCLUIDO" }))).toEqual({
      ok: false,
      error: "Cadastre a criança antes de acompanhar os pedidos.",
    });
  });

  it("limita protocolo e anotações", () => {
    const long = parseForm(rightProgressSchema, fd({ childId: "c1", rightKey: "ciptea", status: "CONCLUIDO", protocol: "1".repeat(81) }));
    expect(long).toEqual({ ok: false, error: "Máximo de 80 caracteres" });
    const notes = parseForm(rightProgressSchema, fd({ childId: "c1", rightKey: "ciptea", status: "CONCLUIDO", notes: "a".repeat(2001) }));
    expect(notes).toEqual({ ok: false, error: "Máximo de 2000 caracteres" });
  });

  it("“Não iniciado” sem nada anotado é acompanhamento vazio", () => {
    expect(isEmptyProgress({ status: "NAO_INICIADO", protocol: undefined, notes: undefined })).toBe(true);
    expect(isEmptyProgress({ status: "NAO_INICIADO", protocol: "1", notes: undefined })).toBe(false);
    expect(isEmptyProgress({ status: "NAO_INICIADO", protocol: undefined, notes: "ligar" })).toBe(false);
    expect(isEmptyProgress({ status: "EM_ANDAMENTO", protocol: undefined, notes: undefined })).toBe(false);
  });

  it("mensagens acolhedoras por situação", () => {
    expect(progressSavedMessage("NAO_INICIADO", "Leo", true)).toBe("Pronto. O acompanhamento de Leo voltou para “Não iniciado”.");
    expect(progressSavedMessage("CONCLUIDO", "Leo", false)).toContain("Leo conseguiu");
    expect(progressSavedMessage("NEGADO", "Leo", false)).toContain("Defensoria Pública");
    expect(progressSavedMessage("EM_ANDAMENTO", "Leo", false)).toBe("Salvo como “Em andamento”.");
  });
});
