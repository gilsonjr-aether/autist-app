import { describe, expect, it } from "vitest";
import { safeNext } from "./redirect";
import { isRealDate } from "./forms";
import { base32Encode, matchTotpStep, totp } from "./totp";

describe("safeNext (open redirect)", () => {
  it("aceita caminhos internos", () => {
    expect(safeNext("/agenda?inicio=2026-10-06")).toBe("/agenda?inicio=2026-10-06");
    expect(safeNext("/convite/abc_DEF-123")).toBe("/convite/abc_DEF-123");
  });
  it("recusa destinos externos e truques", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "/\t/evil.com", "/\n/evil.com", "https://evil.com", "evil.com", "", null, 42, "/%09/evil.com".replace("%09", "\t")]) {
      expect(safeNext(bad)).toBe("/");
    }
  });
});

describe("isRealDate", () => {
  it("só datas que existem", () => {
    expect(isRealDate("2024-02-29")).toBe(true);
    expect(isRealDate("2026-02-29")).toBe(false);
    expect(isRealDate("2026-02-31")).toBe(false);
    expect(isRealDate("2026-13-01")).toBe(false);
    expect(isRealDate("1850-01-01")).toBe(false);
    expect(isRealDate("2026-1-1")).toBe(false);
  });
});

describe("matchTotpStep", () => {
  const secret = base32Encode(Buffer.from("12345678901234567890"));
  it("devolve a janela do código para impedir reuso", () => {
    const now = 1_234_567_890_000;
    const step = Math.floor(now / 30_000);
    expect(matchTotpStep(secret, totp(secret, now), now)).toBe(step);
    expect(matchTotpStep(secret, totp(secret, now - 30_000), now)).toBe(step - 1);
    expect(matchTotpStep(secret, "000000", now)).toBeNull();
  });
});
