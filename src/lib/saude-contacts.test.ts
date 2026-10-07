import { describe, expect, it } from "vitest";
import { emergencyContacts, groupContactsByKind, isPlausiblePhone, mailtoHref, phoneDigits, telHref, whatsappHref } from "./saude-contacts";

describe("telefone", () => {
  it("só dígitos e plausibilidade", () => {
    expect(phoneDigits("(11) 98765-4321")).toBe("11987654321");
    expect(isPlausiblePhone("(11) 98765-4321")).toBe(true);
    expect(isPlausiblePhone("123")).toBe(false);
    expect(isPlausiblePhone("+55 11 98765-4321")).toBe(true);
  });
  it("link para ligar", () => {
    expect(telHref("(11) 98765-4321")).toBe("tel:+5511987654321");
    expect(telHref("011 98765-4321")).toBe("tel:+5511987654321");
    expect(telHref("+55 11 98765-4321")).toBe("tel:+5511987654321");
    expect(telHref("98765-4321")).toBe("tel:987654321");
    expect(telHref("192")).toBe("tel:192");
    expect(telHref("0800 123 4567")).toBe("tel:08001234567");
    expect(telHref("")).toBeNull();
  });
  it("link do WhatsApp com 55 + DDD", () => {
    expect(whatsappHref("(11) 98765-4321")).toBe("https://wa.me/5511987654321");
    expect(whatsappHref("(21) 3456-7890")).toBe("https://wa.me/552134567890");
    expect(whatsappHref("011 98765 4321")).toBe("https://wa.me/5511987654321");
    expect(whatsappHref("+55 (11) 98765-4321")).toBe("https://wa.me/5511987654321");
    expect(whatsappHref("98765-4321")).toBeNull();
    expect(whatsappHref("0800 123 4567")).toBeNull();
    expect(whatsappHref(null)).toBeNull();
  });
  it("e-mail", () => {
    expect(mailtoHref(" ana@clinica.com.br ")).toBe("mailto:ana@clinica.com.br");
    expect(mailtoHref("ana@")).toBeNull();
  });
});

describe("agrupamento", () => {
  const contacts = [
    { name: "Bia", kind: "FONO", isEmergency: false },
    { name: "Ana", kind: "FONO", isEmergency: false },
    { name: "Dr. Caio", kind: "NEUROPEDIATRA", isEmergency: false },
    { name: "Vó Lia", kind: "REDE_APOIO", isEmergency: true },
    { name: "SAMU", kind: "EMERGENCIA", isEmergency: true },
    { name: "Estranho", kind: "INVENTADO", isEmergency: false },
  ];
  it("na ordem dos tipos e por nome", () => {
    const g = groupContactsByKind(contacts);
    expect(g.map((x) => x.kind.value)).toEqual(["FONO", "NEUROPEDIATRA", "REDE_APOIO", "EMERGENCIA", "OUTRO"]);
    expect(g[0].items.map((c) => c.name)).toEqual(["Ana", "Bia"]);
  });
  it("separa responsáveis dos outros contatos de emergência", () => {
    const e = emergencyContacts(contacts);
    expect(e.guardians.map((c) => c.name)).toEqual(["Vó Lia"]);
    expect(e.others.map((c) => c.name)).toEqual(["SAMU"]);
  });
});
