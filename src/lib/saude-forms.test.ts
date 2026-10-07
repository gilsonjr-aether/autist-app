import { describe, expect, it } from "vitest";
import { parseForm } from "./forms";
import { answerSchema, contactSchema, documentSchema, doseSchema, medicationSchema, questionSchema } from "./saude-forms";

function fd(entries: [string, string][]): FormData {
  const f = new FormData();
  for (const [k, v] of entries) f.append(k, v);
  return f;
}

const child = ["childId", "ck123"] as [string, string];

describe("medicação", () => {
  it("aceita horários múltiplos, ordena e tira repetidos", () => {
    const p = parseForm(
      medicationSchema,
      fd([child, ["name", "Remédio X"], ["dosage", "5 mg"], ["times[]", "20:00"], ["times[]", "08:00"], ["times[]", "08:00"], ["times[]", ""]])
    );
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.data.times).toEqual(["08:00", "20:00"]);
  });
  it("aceita remédio sem horário fixo", () => {
    const p = parseForm(medicationSchema, fd([child, ["name", "Remédio X"], ["dosage", "5 mg"]]));
    expect(p.ok && p.data.times).toEqual([]);
  });
  it("recusa horário inválido, nome e dose vazios", () => {
    expect(parseForm(medicationSchema, fd([child, ["name", "X"], ["dosage", "1"], ["times[]", "25:00"]]))).toEqual({
      ok: false,
      error: "Confira os horários (use HH:MM).",
    });
    expect(parseForm(medicationSchema, fd([child, ["dosage", "1"]]))).toMatchObject({ ok: false, error: "Informe o nome do remédio" });
    expect(parseForm(medicationSchema, fd([child, ["name", "X"]]))).toMatchObject({ ok: false, error: "Informe a dose prescrita" });
  });
  it("fim não pode ser antes do início", () => {
    const p = parseForm(
      medicationSchema,
      fd([child, ["name", "X"], ["dosage", "1"], ["startDate", "2026-10-10"], ["endDate", "2026-10-01"]])
    );
    expect(p).toMatchObject({ ok: false, error: "O fim do tratamento não pode ser antes do início." });
  });
  it("recusa id malicioso", () => {
    expect(parseForm(medicationSchema, fd([["childId", "x' OR 1=1"], ["name", "X"], ["dosage", "1"]])).ok).toBe(false);
  });
});

describe("dose", () => {
  it("valida status e horário", () => {
    const base: [string, string][] = [child, ["medicationId", "m1"], ["day", "2026-10-07"], ["time", "08:00"]];
    expect(parseForm(doseSchema, fd([...base, ["status", "DADA"]])).ok).toBe(true);
    expect(parseForm(doseSchema, fd([...base, ["status", "TALVEZ"]])).ok).toBe(false);
    expect(parseForm(doseSchema, fd([child, ["medicationId", "m1"], ["day", "ontem"], ["time", "08:00"], ["status", "DADA"]])).ok).toBe(false);
  });
});

describe("documento", () => {
  it("tipo obrigatório, título opcional", () => {
    expect(parseForm(documentSchema, fd([child, ["kind", "LAUDO"]])).ok).toBe(true);
    expect(parseForm(documentSchema, fd([child, ["kind", "PASSAPORTE"]])).ok).toBe(false);
  });
  it("validade não pode ser antes da emissão; emissão não pode ser no futuro", () => {
    expect(
      parseForm(documentSchema, fd([child, ["kind", "LAUDO"], ["issuedAt", "2026-05-01"], ["expiresAt", "2026-04-01"]]))
    ).toMatchObject({ ok: false, error: "A validade não pode ser antes da emissão." });
    expect(parseForm(documentSchema, fd([child, ["kind", "LAUDO"], ["issuedAt", "2999-01-01"]]))).toMatchObject({ ok: false });
  });
});

describe("contato", () => {
  it("telefone, e-mail e criança", () => {
    const ok = parseForm(
      contactSchema,
      fd([["name", "Ana"], ["kind", "FONO"], ["phone", "(11) 98765-4321"], ["email", "ana@x.com"], ["childId", "familia"], ["isEmergency", "on"]])
    );
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data.childId).toBeUndefined();
      expect(ok.data.isEmergency).toBe(true);
    }
    expect(parseForm(contactSchema, fd([["name", "Ana"], ["kind", "FONO"], ["phone", "12"]]))).toMatchObject({
      ok: false,
      error: "Confira o telefone (com DDD).",
    });
    expect(parseForm(contactSchema, fd([["name", "Ana"], ["kind", "FONO"], ["email", "ana@"]]))).toMatchObject({
      ok: false,
      error: "Confira o e-mail.",
    });
    const withChild = parseForm(contactSchema, fd([["name", "Ana"], ["kind", "FONO"], ["childId", "ck1"]]));
    expect(withChild.ok && withChild.data.childId).toBe("ck1");
    expect(parseForm(contactSchema, fd([["name", "Ana"], ["kind", "FONO"], ["childId", "../x"]])).ok).toBe(false);
  });
});

describe("perguntas", () => {
  it("texto obrigatório e profissional opcional", () => {
    expect(parseForm(questionSchema, fd([child, ["text", "Pode tomar com leite?"]])).ok).toBe(true);
    expect(parseForm(questionSchema, fd([child, ["text", "  "]]))).toMatchObject({ ok: false, error: "Escreva a pergunta" });
    expect(parseForm(questionSchema, fd([child, ["text", "Oi"], ["forKind", "X"]])).ok).toBe(false);
    expect(parseForm(answerSchema, fd([child, ["id", "q1"]])).ok).toBe(true);
  });
});
