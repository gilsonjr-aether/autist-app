import { beforeEach, describe, expect, it, vi } from "vitest";
import { decrypt, encrypt } from "./crypto";
import { generateTotpSecret, totp, verifyTotp } from "./totp";

/*
 * Server actions de Segurança com banco e sessão simulados: senha atual
 * exigida nas mudanças sensíveis, sessão recriada ao trocar a senha,
 * verificação em duas etapas só liga com código válido, e exclusão da conta
 * apaga apenas as famílias em que a pessoa é a única responsável principal.
 */

const RIGHT = "senhaCerta1";

const m = vi.hoisted(() => {
  const baseUser = {
    id: "ana",
    email: "ana@exemplo.com",
    name: "Ana Paula",
    passwordHash: "hash-da-ana",
    sessionVersion: 3,
    failedLogins: 0,
    lockedUntil: null as Date | null,
    totpEnabled: false,
    totpSecret: null as string | null,
    recoveryCodeHash: null as string | null,
    aiConsent: false,
    theme: "auto",
  };
  const user = { ...baseUser };
  const prisma = {
    user: { update: vi.fn(), updateMany: vi.fn(), findUnique: vi.fn(), delete: vi.fn() },
    membership: { findMany: vi.fn() },
    family: { deleteMany: vi.fn(), update: vi.fn() },
    shareLink: { updateMany: vi.fn() },
    loginEvent: { updateMany: vi.fn() },
    $transaction: vi.fn(),
  };
  return {
    baseUser,
    user,
    prisma,
    requireUser: vi.fn(async () => user),
    createSession: vi.fn(),
    destroySession: vi.fn(),
    hashPassword: vi.fn(async (p: string) => `bcrypt(${p})`),
    verifyPassword: vi.fn(async (p: string, _h: string) => p === "senhaCerta1"),
    registerFailure: vi.fn(),
    clearFailures: vi.fn(),
    recordLogin: vi.fn(),
    audit: vi.fn(),
    revalidatePath: vi.fn(),
    redirect: vi.fn((url: string) => {
      const e = new Error("NEXT_REDIRECT") as Error & { digest: string };
      e.digest = `NEXT_REDIRECT;replace;${url};307;`;
      throw e;
    }),
  };
});

vi.mock("@/lib/access", () => ({
  actionError: (e: unknown) => {
    if (e && typeof e === "object" && "digest" in e) throw e;
    return { error: "Não foi possível salvar agora. Tente de novo em instantes." };
  },
}));
vi.mock("@/lib/auth", () => ({
  requireUser: m.requireUser,
  createSession: m.createSession,
  destroySession: m.destroySession,
  hashPassword: m.hashPassword,
  verifyPassword: m.verifyPassword,
  passwordProblem: (p: string) => (p.length < 8 ? "A senha precisa ter pelo menos 8 caracteres." : null),
}));
// Simula as checagens atômicas de src/lib/security.ts com a mesma regra:
// bloqueio ativo recusa, erro conta falha (registerFailure), acerto devolve null.
vi.mock("@/lib/security", () => ({
  registerFailure: m.registerFailure,
  clearFailures: m.clearFailures,
  recordLogin: m.recordLogin,
  checkPasswordAttempt: async (u: { id: string; passwordHash: string; lockedUntil?: Date | null }, pw: string) => {
    if (!pw) return "Digite sua senha atual.";
    if (u.lockedUntil && u.lockedUntil > new Date()) return "Por segurança, a conta ficou bloqueada por alguns minutos depois de várias tentativas erradas. Tente de novo mais tarde.";
    if (!(await m.verifyPassword(pw, u.passwordHash))) {
      await m.registerFailure(u.id);
      return "Senha atual incorreta.";
    }
    return null;
  },
  checkTotpAttempt: async (u: { id: string; totpSecret: string | null }, code: string) => {
    if (!u.totpSecret) return "A verificação em duas etapas não está configurada.";
    if (!verifyTotp(decrypt(u.totpSecret), code)) {
      await m.registerFailure(u.id);
      return "Código incorreto. Confira no aplicativo autenticador e tente de novo.";
    }
    return null;
  },
}));
vi.mock("@/lib/db", () => ({ prisma: m.prisma }));
vi.mock("@/lib/audit", () => ({ audit: m.audit }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));

import {
  cancelTotpSetup,
  changePassword,
  confirmTotp,
  deleteAccount,
  disableTotp,
  setAiConsent,
  setTheme,
  signOutEverywhere,
  startTotpSetup,
  updateEmail,
  updateName,
} from "@/actions/seguranca";

function form(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.append(k, v);
  return fd;
}

async function expectRedirect(p: Promise<unknown>, url: string) {
  await expect(p).rejects.toMatchObject({ digest: expect.stringContaining(`;${url};`) });
}

/** Nada do que a pessoa digitou (senha, código, e-mail) pode ir para o audit. */
function auditText(): string {
  return JSON.stringify(m.audit.mock.calls);
}

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(m.user, m.baseUser);
  m.prisma.user.update.mockImplementation(async (args: { data: Record<string, unknown> }) => ({
    ...args.data,
    id: m.user.id,
    sessionVersion: m.user.sessionVersion + 1,
  }));
  m.prisma.user.updateMany.mockResolvedValue({ count: 1 });
  m.prisma.user.findUnique.mockResolvedValue(null);
  m.prisma.$transaction.mockImplementation(async (fn: (tx: typeof m.prisma) => unknown) => fn(m.prisma));
});

describe("changePassword", () => {
  const ok = { currentPassword: RIGHT, newPassword: "novaSenha42", confirmPassword: "novaSenha42" };

  it("recusa senha atual errada e conta a falha", async () => {
    const r = await changePassword(undefined, form({ ...ok, currentPassword: "errada123" }));
    expect(r).toEqual({ error: "Senha atual incorreta." });
    expect(m.registerFailure).toHaveBeenCalledWith("ana");
    expect(m.prisma.user.update).not.toHaveBeenCalled();
  });

  it("confere a confirmação e as regras antes de olhar a senha atual", async () => {
    expect(await changePassword(undefined, form({ ...ok, confirmPassword: "outra4321" }))).toMatchObject({
      error: expect.stringMatching(/confirmação/),
    });
    expect(await changePassword(undefined, form({ ...ok, newPassword: "curta1", confirmPassword: "curta1" }))).toMatchObject({
      error: expect.stringMatching(/8 caracteres/),
    });
    expect(await changePassword(undefined, form({ ...ok, newPassword: RIGHT, confirmPassword: RIGHT }))).toMatchObject({
      error: expect.stringMatching(/diferente/),
    });
    expect(m.verifyPassword).not.toHaveBeenCalled();
  });

  it("respeita o bloqueio temporário", async () => {
    m.user.lockedUntil = new Date(Date.now() + 60_000);
    const r = await changePassword(undefined, form(ok));
    expect(r?.error).toMatch(/bloqueada/);
    expect(m.verifyPassword).not.toHaveBeenCalled();
  });

  it("grava o hash, derruba as outras sessões e mantém este aparelho", async () => {
    const r = await changePassword(undefined, form(ok));
    expect(r?.ok).toMatch(/Senha trocada/);
    const args = m.prisma.user.update.mock.calls[0][0];
    expect(args.where).toEqual({ id: "ana" });
    expect(args.data).toMatchObject({ passwordHash: "bcrypt(novaSenha42)", sessionVersion: { increment: 1 }, lockedUntil: null });
    expect(m.createSession).toHaveBeenCalledWith(expect.objectContaining({ id: "ana", sessionVersion: 4 }));
    expect(m.audit).toHaveBeenCalledWith({ user: m.user }, "PASSWORD", "User", "ana", "Senha alterada");
    expect(auditText()).not.toContain("novaSenha42");
  });
});

describe("verificação em duas etapas", () => {
  it("começa gravando um segredo cifrado, ainda desligado", async () => {
    await expectRedirect(startTotpSetup(form({})), "/seguranca/duas-etapas");
    const args = m.prisma.user.updateMany.mock.calls[0][0];
    expect(args.where).toEqual({ id: "ana", totpEnabled: false });
    expect(args.data.totpSecret).toMatch(/^v1:/);
    expect(decrypt(args.data.totpSecret)).toMatch(/^[A-Z2-7]{32}$/);
  });

  it("não troca o segredo de quem já tem a verificação ligada", async () => {
    m.user.totpEnabled = true;
    await expectRedirect(startTotpSetup(form({})), "/seguranca/duas-etapas");
    expect(m.prisma.user.updateMany).not.toHaveBeenCalled();
  });

  it("cancelar apaga só o segredo pendente", async () => {
    await expectRedirect(cancelTotpSetup(form({})), "/seguranca/duas-etapas");
    expect(m.prisma.user.updateMany).toHaveBeenCalledWith({ where: { id: "ana", totpEnabled: false }, data: { totpSecret: null } });
  });

  it("só liga com o código certo do aplicativo e a senha", async () => {
    const secret = generateTotpSecret();
    m.user.totpSecret = encrypt(secret);

    expect(await confirmTotp(undefined, form({ code: "12", password: RIGHT }))).toMatchObject({ error: expect.stringMatching(/6 números/) });
    const wrongCode = String((Number(totp(secret)) + 1) % 1_000_000).padStart(6, "0");
    expect(await confirmTotp(undefined, form({ code: wrongCode, password: RIGHT }))).toMatchObject({ error: expect.stringMatching(/não confere/) });
    expect(await confirmTotp(undefined, form({ code: totp(secret), password: "errada123" }))).toEqual({ error: "Senha atual incorreta." });
    expect(m.prisma.user.updateMany).not.toHaveBeenCalled();

    const code = totp(secret);
    await expectRedirect(confirmTotp(undefined, form({ code: `${code.slice(0, 3)} ${code.slice(3)}`, password: RIGHT })), "/seguranca/duas-etapas?ativada=1");
    expect(m.prisma.user.updateMany).toHaveBeenCalledWith({
      where: { id: "ana", totpEnabled: false, totpSecret: m.user.totpSecret },
      // ligar o 2FA também desconecta os outros aparelhos
      data: { totpEnabled: true, sessionVersion: { increment: 1 }, failedLogins: 0, lockedUntil: null },
    });
    expect(m.audit).toHaveBeenCalledWith({ user: m.user }, "TOTP_ON", "User", "ana", expect.any(String));
    expect(auditText()).not.toContain(code);
  });

  it("avisa quando o segredo mudou em outra tela", async () => {
    const secret = generateTotpSecret();
    m.user.totpSecret = encrypt(secret);
    m.prisma.user.updateMany.mockResolvedValueOnce({ count: 0 });
    const r = await confirmTotp(undefined, form({ code: totp(secret), password: RIGHT }));
    expect(r?.error).toMatch(/outra tela/);
  });

  it("desligar exige senha e código atual", async () => {
    const secret = generateTotpSecret();
    m.user.totpEnabled = true;
    m.user.totpSecret = encrypt(secret);
    const wrongCode = String((Number(totp(secret)) + 7) % 1_000_000).padStart(6, "0");

    expect(await disableTotp(undefined, form({ code: wrongCode, password: RIGHT }))).toMatchObject({ error: expect.stringMatching(/incorreto/) });
    expect(m.registerFailure).toHaveBeenCalledTimes(1);
    expect(await disableTotp(undefined, form({ code: totp(secret), password: "errada123" }))).toEqual({ error: "Senha atual incorreta." });
    expect(m.prisma.user.update).not.toHaveBeenCalled();

    await expectRedirect(disableTotp(undefined, form({ code: totp(secret), password: RIGHT })), "/seguranca/duas-etapas?desativada=1");
    expect(m.prisma.user.update).toHaveBeenCalledWith({
      where: { id: "ana" },
      data: { totpEnabled: false, totpSecret: null, totpLastStep: null, failedLogins: 0, lockedUntil: null },
    });
    expect(m.audit).toHaveBeenCalledWith({ user: m.user }, "TOTP_OFF", "User", "ana", expect.any(String));
  });
});

describe("aparelhos", () => {
  it("sair de todos incrementa a versão da sessão e recria a deste aparelho", async () => {
    await expectRedirect(signOutEverywhere(form({})), "/seguranca/acessos?saiu=1");
    expect(m.prisma.user.update).toHaveBeenCalledWith({
      where: { id: "ana" },
      data: { sessionVersion: { increment: 1 } },
      select: { id: true, sessionVersion: true },
    });
    expect(m.createSession).toHaveBeenCalledTimes(1);
    expect(m.audit).toHaveBeenCalledWith({ user: m.user }, "LOGOUT_ALL", "User", "ana", expect.any(String));
  });

  it("volta com aviso se algo der errado", async () => {
    m.prisma.user.update.mockRejectedValueOnce(new Error("banco fora"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expectRedirect(signOutEverywhere(form({})), "/seguranca/acessos?erro=1");
    expect(m.createSession).not.toHaveBeenCalled();
  });
});

describe("privacidade e conta", () => {
  it("liga e desliga o consentimento para IA", async () => {
    const on = await setAiConsent(undefined, form({ aiConsent: "on" }));
    expect(on?.ok).toMatch(/ativado/);
    expect(m.prisma.user.update).toHaveBeenCalledWith({ where: { id: "ana" }, data: { aiConsent: true } });
    expect(m.audit).toHaveBeenCalledWith({ user: m.user }, "CONSENT", "User", "ana", expect.stringMatching(/dado/));

    m.user.aiConsent = true;
    const off = await setAiConsent(undefined, form({ aiConsent: "off" }));
    expect(off?.ok).toMatch(/desativado/);
    expect(m.prisma.user.update).toHaveBeenLastCalledWith({ where: { id: "ana" }, data: { aiConsent: false } });

    expect(await setAiConsent(undefined, form({ aiConsent: "talvez" }))).toMatchObject({ error: expect.any(String) });
  });

  it("valida e salva o nome", async () => {
    expect(await updateName(undefined, form({ name: "A" }))).toMatchObject({ error: expect.stringMatching(/2 letras/) });
    expect(await updateName(undefined, form({ name: "  Ana Paula Souza " }))).toEqual({ ok: "Nome salvo!" });
    expect(m.prisma.user.update).toHaveBeenCalledWith({ where: { id: "ana" }, data: { name: "Ana Paula Souza" } });
  });

  it("troca o e-mail só com senha, formato válido e endereço livre", async () => {
    expect(await updateEmail(undefined, form({ email: "sem-arroba", password: RIGHT }))).toMatchObject({ error: expect.stringMatching(/e-mail/) });
    expect(await updateEmail(undefined, form({ email: "ANA@exemplo.com", password: RIGHT }))).toMatchObject({ error: expect.stringMatching(/já é o e-mail/) });
    expect(await updateEmail(undefined, form({ email: "nova@exemplo.com", password: "errada123" }))).toEqual({ error: "Senha atual incorreta." });

    m.prisma.user.findUnique.mockResolvedValueOnce({ id: "outra" });
    expect(await updateEmail(undefined, form({ email: "nova@exemplo.com", password: RIGHT }))).toMatchObject({ error: expect.stringMatching(/em uso/) });
    expect(m.prisma.user.update).not.toHaveBeenCalled();

    const r = await updateEmail(undefined, form({ email: " Nova@Exemplo.com ", password: RIGHT }));
    expect(r?.ok).toMatch(/E-mail alterado/);
    expect(m.prisma.user.update).toHaveBeenCalledWith({
      where: { id: "ana" },
      data: { email: "nova@exemplo.com", failedLogins: 0, lockedUntil: null },
    });
    expect(auditText()).not.toContain("nova@exemplo.com");
  });

  it("aceita só os temas conhecidos", async () => {
    expect(await setTheme(undefined, form({ theme: "roxo" }))).toEqual({ error: "Escolha um tema." });
    expect(await setTheme(undefined, form({ theme: "dark" }))).toEqual({ ok: "Tema salvo." });
    expect(m.prisma.user.update).toHaveBeenCalledWith({ where: { id: "ana" }, data: { theme: "dark" } });
    expect(m.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });
});

describe("deleteAccount", () => {
  const memberships = [
    {
      familyId: "f1",
      role: "OWNER",
      family: { name: "Família do Theo", members: [{ userId: "ana", role: "OWNER" }, { userId: "vo", role: "EDITOR" }] },
    },
    {
      familyId: "f2",
      role: "OWNER",
      family: { name: "Família da Bia", members: [{ userId: "ana", role: "OWNER" }, { userId: "pai", role: "OWNER" }] },
    },
    {
      familyId: "f3",
      role: "VIEWER",
      family: { name: "Família da Lua", members: [{ userId: "mae", role: "OWNER" }, { userId: "ana", role: "VIEWER" }] },
    },
  ];

  beforeEach(() => {
    m.prisma.membership.findMany.mockResolvedValue(memberships);
  });

  it("exige digitar EXCLUIR e a senha atual", async () => {
    expect(await deleteAccount(undefined, form({ confirmation: "sim", password: RIGHT, familiesToDelete: "f1" }))).toMatchObject({
      error: expect.stringMatching(/EXCLUIR/),
    });
    expect(await deleteAccount(undefined, form({ confirmation: "EXCLUIR", password: "errada123", familiesToDelete: "f1" }))).toEqual({
      error: "Senha atual incorreta.",
    });
    expect(m.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("não faz nada se as famílias mudaram desde que a tela abriu", async () => {
    const r = await deleteAccount(undefined, form({ confirmation: "excluir", password: RIGHT, familiesToDelete: "" }));
    expect(r?.error).toMatch(/mudaram/);
    expect(m.prisma.family.deleteMany).not.toHaveBeenCalled();
    expect(m.prisma.user.delete).not.toHaveBeenCalled();
    expect(m.destroySession).not.toHaveBeenCalled();
  });

  it("apaga só a família em que é a única responsável e depois a conta", async () => {
    await expectRedirect(
      deleteAccount(undefined, form({ confirmation: " Excluir ", password: RIGHT, familiesToDelete: "f1" })),
      "/login?conta=excluida"
    );
    expect(m.prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining({ isolationLevel: "Serializable" }));
    expect(m.prisma.membership.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "ana" } }));
    expect(m.prisma.user.updateMany).toHaveBeenCalledWith({ where: { activeFamilyId: { in: ["f1"] } }, data: { activeFamilyId: null } });
    expect(m.prisma.family.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ["f1"] } } });
    expect(m.prisma.loginEvent.updateMany).toHaveBeenCalledWith({ where: { userId: "ana" }, data: { userId: null } });
    expect(m.prisma.user.delete).toHaveBeenCalledWith({ where: { id: "ana" } });
    expect(m.recordLogin).toHaveBeenCalledWith({ email: "ana@exemplo.com", success: true, reason: "ACCOUNT_DELETED" });
    expect(m.destroySession).toHaveBeenCalledTimes(1);
  });

  it("sem família para apagar, só sai das famílias e apaga a conta", async () => {
    m.prisma.membership.findMany.mockResolvedValue([memberships[1], memberships[2]]);
    await expectRedirect(
      deleteAccount(undefined, form({ confirmation: "EXCLUIR", password: RIGHT, familiesToDelete: "" })),
      "/login?conta=excluida"
    );
    expect(m.prisma.family.deleteMany).not.toHaveBeenCalled();
    expect(m.prisma.user.delete).toHaveBeenCalledWith({ where: { id: "ana" } });
  });
});
