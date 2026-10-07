import { describe, expect, it } from "vitest";
import { ageSentence, cardGreeting, cardHref, parseHiddenSections, toggleSectionHref } from "./crianca-card";

describe("seções escondidas do cartão", () => {
  it("lê lista separada por vírgula e parâmetros repetidos", () => {
    expect([...parseHiddenSections("alergias,contatos")]).toEqual(["alergias", "contatos"]);
    expect([...parseHiddenSections(["alergias", "gosta"])]).toEqual(["alergias", "gosta"]);
    expect([...parseHiddenSections(" Alergias , ,xyz")]).toEqual(["alergias"]);
    expect(parseHiddenSections(undefined).size).toBe(0);
    expect(parseHiddenSections("").size).toBe(0);
  });
  it("monta o link na ordem do cartão", () => {
    expect(cardHref([])).toBe("/crianca/cartao");
    expect(cardHref(["contatos", "alergias"])).toBe("/crianca/cartao?sem=alergias,contatos");
  });
  it("alterna uma seção", () => {
    const hidden = new Set(["alergias"]);
    expect(toggleSectionHref(hidden, "alergias")).toBe("/crianca/cartao");
    expect(toggleSectionHref(hidden, "idade")).toBe("/crianca/cartao?sem=idade,alergias");
  });
});

describe("textos", () => {
  it("saudação e idade", () => {
    expect(cardGreeting("Theo", "🧩")).toBe("Oi! Eu sou Theo 🧩");
    expect(ageSentence("5 anos e 2 meses")).toBe("Tenho 5 anos e 2 meses.");
    expect(ageSentence("")).toBeNull();
  });
});
