import { SignJWT, jwtVerify } from "jose";

/*
 * Tokens de sessão (sem acesso ao banco), usados pelo middleware (edge) e
 * pelo servidor. A validação completa (sessionVersion, usuário existe)
 * acontece em src/lib/auth.ts.
 */

export const SESSION_COOKIE = "ca_session";
export const TWO_FACTOR_COOKIE = "ca_2fa";
export const SESSION_DAYS = 14;

function secret(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_SECRET não configurado");
  return new TextEncoder().encode(s);
}

export type SessionPayload = { sub: string; sv: number };

export async function signSession(userId: string, sessionVersion: number): Promise<string> {
  return new SignJWT({ sv: sessionVersion, typ: "session" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (payload.typ !== "session" || typeof payload.sub !== "string") return null;
    return { sub: payload.sub, sv: Number(payload.sv ?? 0) };
  } catch {
    return null;
  }
}

/** Etapa intermediária do login com 2FA: senha certa, falta o código. Vale 5 minutos. */
export async function signTwoFactor(userId: string): Promise<string> {
  return new SignJWT({ typ: "2fa" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(secret());
}

export async function verifyTwoFactor(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    return payload.typ === "2fa" && typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}
