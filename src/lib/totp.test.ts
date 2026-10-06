import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, hotp, totp, verifyTotp } from "./totp";

describe("TOTP RFC 6238", () => {
  // Vetor de teste do RFC 6238 (SHA-1): segredo ASCII "12345678901234567890"
  const secret = base32Encode(Buffer.from("12345678901234567890"));
  it("base32 ida e volta", () => {
    expect(base32Decode(secret).toString()).toBe("12345678901234567890");
  });
  it("vetores oficiais (6 dígitos)", () => {
    expect(totp(secret, 59_000)).toBe("287082");
    expect(totp(secret, 1_111_111_109_000)).toBe("081804");
    expect(totp(secret, 1_234_567_890_000)).toBe("005924");
    expect(hotp(secret, 0)).toBe("755224");
  });
  it("aceita janela vizinha e recusa código errado", () => {
    const now = 1_234_567_890_000;
    expect(verifyTotp(secret, totp(secret, now - 30_000), now)).toBe(true);
    expect(verifyTotp(secret, "000000", now)).toBe(false);
    expect(verifyTotp(secret, "12345", now)).toBe(false);
  });
});
