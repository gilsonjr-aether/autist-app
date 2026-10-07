import { createHmac, randomBytes } from "node:crypto";

/*
 * TOTP (RFC 6238) compatível com Google Authenticator, Microsoft
 * Authenticator, Authy etc.: SHA-1, 6 dígitos, janela de 30 s.
 * Implementado sem dependências para manter o controle do código.
 */

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    value = (value << 5) | ALPHABET.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

export function hotp(secret: string, counter: number): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac("sha1", base32Decode(secret)).update(msg).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    (hmac[offset + 1] << 16) |
    (hmac[offset + 2] << 8) |
    hmac[offset + 3];
  return String(code % 1_000_000).padStart(6, "0");
}

export function totp(secret: string, timeMs: number = Date.now()): string {
  return hotp(secret, Math.floor(timeMs / 30_000));
}

/**
 * Janela (step) do código, aceitando a atual e ±1 (relógio do celular
 * adiantado/atrasado). null se não confere. Use o step para impedir reuso.
 */
export function matchTotpStep(secret: string, code: string, timeMs: number = Date.now()): number | null {
  const c = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return null;
  const step = Math.floor(timeMs / 30_000);
  for (const d of [-1, 0, 1]) {
    if (hotp(secret, step + d) === c) return step + d;
  }
  return null;
}

/** Aceita o código da janela atual e de ±1 janela. */
export function verifyTotp(secret: string, code: string, timeMs: number = Date.now()): boolean {
  return matchTotpStep(secret, code, timeMs) !== null;
}

export function otpauthUrl(secret: string, email: string, issuer = "Caminho Azul"): string {
  const label = encodeURIComponent(`${issuer}:${email}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}
