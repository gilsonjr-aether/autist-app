import { describe, expect, it } from "vitest";
import { decrypt, decryptOpt, encrypt, encryptOpt, sha256 } from "./crypto";

describe("criptografia de campos", () => {
  it("cifra e decifra, com IV diferente a cada vez", () => {
    const a = encrypt("Crise forte no mercado");
    const b = encrypt("Crise forte no mercado");
    expect(a).not.toBe(b);
    expect(a.startsWith("v1:")).toBe(true);
    expect(a).not.toContain("mercado");
    expect(decrypt(a)).toBe("Crise forte no mercado");
  });
  it("opcionais e legado", () => {
    expect(encryptOpt("  ")).toBeNull();
    expect(decryptOpt(null)).toBeNull();
    expect(decrypt("texto antigo")).toBe("texto antigo");
  });
  it("detecta adulteração", () => {
    const c = encrypt("segredo");
    const broken = c.slice(0, -2) + (c.endsWith("A") ? "B" : "A") + c.slice(-1);
    expect(decrypt(broken)).toBe("[conteúdo protegido indisponível]");
  });
  it("hash de token", () => {
    expect(sha256("abc")).toHaveLength(64);
  });
});
