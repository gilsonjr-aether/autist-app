import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";

/*
 * Criptografia de campos sensíveis (LGPD): anotações do diário, ficha da
 * criança, dados de saúde. AES-256-GCM com IV aleatório por valor.
 * Formato gravado no banco: "v1:<iv base64url>:<tag base64url>:<dados base64url>".
 *
 * A chave vem de DATA_ENCRYPTION_KEY (64 hex = 32 bytes). Sem ela o app
 * recusa gravar texto sensível em produção.
 */

const PREFIX = "v1:";

function key(): Buffer {
  const hex = process.env.DATA_ENCRYPTION_KEY;
  if (hex && /^[0-9a-fA-F]{64}$/.test(hex)) return Buffer.from(hex, "hex");
  if (process.env.NODE_ENV === "production") {
    throw new Error("DATA_ENCRYPTION_KEY ausente ou inválida (precisa de 64 caracteres hex).");
  }
  // Desenvolvimento/testes: chave derivada fixa, nunca usada em produção.
  return createHash("sha256").update("caminho-azul-dev-key").digest();
}

/** Texto mostrado quando um valor não pôde ser decifrado (chave trocada/dado corrompido). */
export const UNREADABLE = "[conteúdo protegido indisponível]";

export function encrypt(plain: string): string {
  // Se um formulário devolver o marcador de "ilegível", recusa salvar: gravar
  // o marcador apagaria o texto original, que ainda pode ser recuperado.
  if (plain.includes(UNREADABLE)) {
    throw new Error("Este texto protegido não pôde ser lido e não será sobrescrito. Recarregue a página ou fale com o suporte.");
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return PREFIX + [iv, tag, data].map((b) => b.toString("base64url")).join(":");
}

export function decrypt(stored: string): string {
  if (!stored.startsWith(PREFIX)) return stored; // valor legado em texto puro
  const [ivB, tagB, dataB] = stored.slice(PREFIX.length).split(":");
  try {
    const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(ivB, "base64url"));
    decipher.setAuthTag(Buffer.from(tagB, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(dataB, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return UNREADABLE;
  }
}

/** Cifra texto opcional: vazio/só espaços vira null. */
export function encryptOpt(value: string | null | undefined): string | null {
  const v = value?.trim();
  return v ? encrypt(v) : null;
}

/** Decifra texto opcional. */
export function decryptOpt(value: string | null | undefined): string | null {
  return value ? decrypt(value) : null;
}

/** Token aleatório para links (convite, compartilhamento). */
export function randomToken(bytes = 24): string {
  return randomBytes(bytes).toString("base64url");
}

/** Hash SHA-256 (hex) para guardar tokens de link sem guardar o token. */
export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
