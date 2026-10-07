import { describe, expect, it } from "vitest";
import { parseForm } from "./forms";
import { parseLocalDateTime } from "./dates";
import { ageText, callName, childFormSchema, childPlainColumns, colorName, profileCompleteness, validateChildDates } from "./crianca-profile";

function fd(entries: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.append(k, v);
  return f;
}

describe("formulário da criança", () => {
  it("aceita o mínimo e aplica padrões", () => {
    const p = parseForm(childFormSchema, fd({ name: "  Theo Souza " }));
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.data.name).toBe("Theo Souza");
    expect(p.data.emoji).toBe("🧩");
    expect(p.data.color).toBe("#3b82a0");
    expect(p.data.diagnosisStatus).toBe("DIAGNOSTICADO");
    const cols = childPlainColumns(p.data);
    expect(cols.nickname).toBeNull();
    expect(cols.birthDate).toBeNull();
    expect(cols.communication).toBeNull();
  });
  it("exige nome", () => {
    const p = parseForm(childFormSchema, fd({ name: "   " }));
    expect(p).toEqual({ ok: false, error: "Informe o nome da criança" });
  });
  it("rejeita opções inventadas", () => {
    expect(parseForm(childFormSchema, fd({ name: "A", emoji: "💣" })).ok).toBe(false);
    expect(parseForm(childFormSchema, fd({ name: "A", color: "#000000" })).ok).toBe(false);
    expect(parseForm(childFormSchema, fd({ name: "A", communication: "TELEPATIA" })).ok).toBe(false);
    expect(parseForm(childFormSchema, fd({ name: "A", diagnosisStatus: "X" })).ok).toBe(false);
  });
  it("comunicação vazia vira não informado", () => {
    const p = parseForm(childFormSchema, fd({ name: "A", communication: "" }));
    expect(p.ok && p.data.communication).toBeUndefined();
  });
  it("converte datas no fuso de Brasília", () => {
    const p = parseForm(childFormSchema, fd({ name: "A", birthDate: "2021-03-15" }));
    expect(p.ok).toBe(true);
    if (p.ok) expect(childPlainColumns(p.data).birthDate?.toISOString()).toBe("2021-03-15T03:00:00.000Z");
  });
  it("limita textos longos", () => {
    expect(parseForm(childFormSchema, fd({ name: "A", likes: "x".repeat(2001) })).ok).toBe(false);
  });
});

describe("datas da criança", () => {
  const now = parseLocalDateTime("2026-10-07", "10:00");
  it("nascimento", () => {
    expect(validateChildDates({ birthDate: "2026-10-08" }, now)).toMatch(/futuro/);
    expect(validateChildDates({ birthDate: "1980-01-01" }, now)).toMatch(/Confira/);
    expect(validateChildDates({ birthDate: "2020-01-01" }, now)).toBeNull();
  });
  it("diagnóstico", () => {
    expect(validateChildDates({ diagnosisDate: "2026-12-01" }, now)).toMatch(/futuro/);
    expect(validateChildDates({ birthDate: "2022-01-01", diagnosisDate: "2021-01-01" }, now)).toMatch(/antes do nascimento/);
    expect(validateChildDates({ birthDate: "2022-01-01", diagnosisDate: "2024-05-01" }, now)).toBeNull();
  });
});

describe("ajudantes", () => {
  it("nome de chamada", () => {
    expect(callName({ name: "Theo Souza", nickname: null })).toBe("Theo");
    expect(callName({ name: "Theodoro", nickname: " Theo " })).toBe("Theo");
  });
  it("idade em texto", () => {
    const now = parseLocalDateTime("2026-10-07", "10:00");
    expect(ageText(null, now)).toBe("");
    expect(ageText(parseLocalDateTime("2026-10-01"), now)).toBe("Menos de 1 mês");
    expect(ageText(parseLocalDateTime("2021-08-07"), now)).toBe("5 anos e 2 meses");
    expect(ageText(parseLocalDateTime("2026-12-01"), now)).toBe("");
  });
  it("completude da ficha", () => {
    expect(profileCompleteness({})).toEqual({ filled: 0, total: 8, pct: 0 });
    expect(profileCompleteness({ likes: "trens", dislikes: "  ", calming: "música" })).toEqual({ filled: 2, total: 8, pct: 25 });
  });
  it("nome das cores", () => {
    expect(colorName("#3b82a0")).toBe("Azul-petróleo");
    expect(colorName("#123456")).toBe("Cor");
  });
});
