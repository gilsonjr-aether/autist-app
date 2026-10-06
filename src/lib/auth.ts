import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "./db";
import {
  SESSION_COOKIE,
  SESSION_DAYS,
  TWO_FACTOR_COOKIE,
  signSession,
  signTwoFactor,
  verifySession,
  verifyTwoFactor,
} from "./session-token";

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

const cookieBase = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export async function createSession(user: { id: string; sessionVersion: number }): Promise<void> {
  const token = await signSession(user.id, user.sessionVersion);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, { ...cookieBase, maxAge: SESSION_DAYS * 24 * 60 * 60 });
  store.delete(TWO_FACTOR_COOKIE);
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  store.delete(TWO_FACTOR_COOKIE);
  store.delete("ca_child");
}

export async function startTwoFactor(userId: string): Promise<void> {
  const store = await cookies();
  store.set(TWO_FACTOR_COOKIE, await signTwoFactor(userId), { ...cookieBase, maxAge: 5 * 60 });
}

export async function pendingTwoFactorUserId(): Promise<string | null> {
  const store = await cookies();
  return verifyTwoFactor(store.get(TWO_FACTOR_COOKIE)?.value);
}

export async function clearTwoFactor(): Promise<void> {
  const store = await cookies();
  store.delete(TWO_FACTOR_COOKIE);
}

/**
 * Usuário logado ou null. Confere a versão da sessão: trocar a senha ou
 * "sair de todos os aparelhos" incrementa sessionVersion e derruba os
 * cookies antigos. `cache` roda a consulta uma vez por requisição.
 */
export const getCurrentUser = cache(async () => {
  if (!hasDatabase()) return null;
  const store = await cookies();
  const session = await verifySession(store.get(SESSION_COOKIE)?.value).catch(() => null);
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.sub } });
  if (!user || user.sessionVersion !== session.sv) return null;
  return user;
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/** Páginas e actions protegidas. Sem sessão válida, vai para /login. */
export async function requireUser(): Promise<CurrentUser> {
  if (!hasDatabase()) redirect("/configurar");
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Tema salvo: "auto" segue o sistema. */
export async function getThemePreference(): Promise<"auto" | "light" | "dark"> {
  try {
    const t = (await getCurrentUser())?.theme;
    return t === "light" || t === "dark" ? t : "auto";
  } catch {
    return "auto";
  }
}

/** Regras de senha: mínimo 8, com letra e número, fora da lista das mais comuns. */
const COMMON = new Set([
  "12345678", "123456789", "1234567890", "password", "password1", "senha123", "senha1234",
  "qwerty123", "abc12345", "11111111", "00000000", "mudar123", "brasil123", "iloveyou1",
]);

export function passwordProblem(password: string): string | null {
  if (password.length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
  if (password.length > 128) return "A senha pode ter no máximo 128 caracteres.";
  if (!/[A-Za-zÀ-ÿ]/.test(password) || !/\d/.test(password))
    return "Use letras e números na senha.";
  if (COMMON.has(password.toLowerCase())) return "Essa senha é muito comum. Escolha outra.";
  return null;
}
