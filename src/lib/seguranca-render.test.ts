import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { encrypt } from "./crypto";
import { generateTotpSecret } from "./totp";

/*
 * Render das telas de Segurança (sem banco): checklist de proteção, as três
 * fases da verificação em duas etapas, histórico com IP mascarado,
 * privacidade e o aviso de exclusão da conta.
 */

await vi.hoisted(async () => {
  const React = await import("react");
  (globalThis as unknown as { React: typeof React }).React = React;
});

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

const m = vi.hoisted(() => {
  const base = {
    id: "ana",
    email: "ana@exemplo.com",
    name: "Ana Paula",
    passwordHash: "hash",
    sessionVersion: 0,
    failedLogins: 0,
    lockedUntil: null as Date | null,
    totpEnabled: false,
    totpSecret: null as string | null,
    recoveryCodeHash: null as string | null,
    aiConsent: false,
    theme: "auto",
    consentAt: new Date("2026-01-10T12:00:00Z"),
    createdAt: new Date("2026-01-10T12:00:00Z"),
  };
  return {
    base,
    user: { ...base },
    prisma: {
      loginEvent: { findFirst: vi.fn(), findMany: vi.fn() },
      auditLog: { findFirst: vi.fn(), findMany: vi.fn() },
      membership: { findMany: vi.fn() },
    },
  };
});

vi.mock("@/lib/db", () => ({ prisma: m.prisma }));
vi.mock("@/lib/auth", () => ({
  requireUser: vi.fn(async () => m.user),
  getCurrentUser: vi.fn(async () => m.user),
  createSession: vi.fn(),
  destroySession: vi.fn(),
  hashPassword: vi.fn(),
  verifyPassword: vi.fn(),
  passwordProblem: vi.fn(),
}));
vi.mock("@/lib/security", () => ({ registerFailure: vi.fn(), clearFailures: vi.fn(), recordLogin: vi.fn() }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), usePathname: () => "/seguranca" }));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import SecurityPage from "@/app/(app)/seguranca/page";
import TwoFactorPage from "@/app/(app)/seguranca/duas-etapas/page";
import AccessPage from "@/app/(app)/seguranca/acessos/page";
import PrivacyPage from "@/app/(app)/seguranca/privacidade/page";
import DeleteAccountPage from "@/app/(app)/seguranca/excluir-conta/page";
import AccountPage from "@/app/(app)/seguranca/conta/page";
import ChangePasswordPage from "@/app/(app)/seguranca/senha/page";
import RecoveryCodePage from "@/app/(app)/seguranca/recuperacao/page";

const sp = <T extends object>(v: T) => Promise.resolve(v);
const names = (html: string) => [...html.matchAll(/name="([^"]+)"/g)].map((x) => x[1]);

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(m.user, m.base);
  m.prisma.loginEvent.findFirst.mockResolvedValue({ createdAt: new Date(), userAgent: IPHONE });
  m.prisma.loginEvent.findMany.mockResolvedValue([]);
  m.prisma.auditLog.findFirst.mockResolvedValue(null);
  m.prisma.auditLog.findMany.mockResolvedValue([]);
  m.prisma.membership.findMany.mockResolvedValue([]);
});

describe("/seguranca", () => {
  it("mostra o nível de proteção e o que falta", async () => {
    const html = renderToStaticMarkup(await SecurityPage({ searchParams: sp({}) }));
    expect(html).toContain("Básica");
    expect(html).toContain("Senha forte");
    expect(html).toContain("Ainda não gerado");
    expect(html).toContain("Desligada");
    expect(html).toContain('href="/seguranca/recuperacao"');
    expect(html).toContain("iPhone · Safari");
    expect(html).toContain('href="/seguranca/excluir-conta"');
    expect(html).not.toContain("Senha redefinida com o código");
  });

  it("avisa depois de recuperar a conta com o código", async () => {
    const html = renderToStaticMarkup(await SecurityPage({ searchParams: sp({ recuperado: "1" }) }));
    expect(html).toContain("Senha redefinida com o código.");
    expect(html).toContain("Ele não vale mais: gere um novo e reative a verificação em duas etapas.");
  });

  it("fica forte com tudo ativo e alerta falhas recentes", async () => {
    m.user.totpEnabled = true;
    m.user.recoveryCodeHash = "hash";
    m.prisma.loginEvent.findMany.mockResolvedValue([
      { success: false, createdAt: new Date(Date.now() - 3600_000) },
      { success: false, createdAt: new Date(Date.now() - 7200_000) },
    ]);
    const html = renderToStaticMarkup(await SecurityPage({ searchParams: sp({}) }));
    expect(html).toContain("Forte");
    expect(html).toContain("2 tentativas de entrada que deram errado");
  });
});

describe("/seguranca/duas-etapas", () => {
  it("desligada: explica e oferece começar", async () => {
    const html = renderToStaticMarkup(await TwoFactorPage({ searchParams: sp({}) }));
    expect(html).toContain("Google Authenticator");
    expect(html).toContain("Microsoft Authenticator");
    expect(html).toContain("Começar a ativar");
    expect(html).toContain("Antes, gere o código de recuperação");
    expect(names(html)).not.toContain("code");
  });

  it("configurando: QR code, chave em blocos e código para confirmar", async () => {
    const secret = generateTotpSecret();
    m.user.totpSecret = encrypt(secret);
    const html = renderToStaticMarkup(await TwoFactorPage({ searchParams: sp({}) }));
    expect(html).toMatch(/<img[^>]+src="data:image\/png;base64,/);
    expect(html).toContain(secret.slice(0, 4) + " " + secret.slice(4, 8));
    expect(html).toContain(`otpauth://totp/`);
    expect(names(html)).toEqual(expect.arrayContaining(["code", "password"]));
    expect(html.toLowerCase()).toContain('autocomplete="one-time-code"');
    expect(html).toContain("Cancelar e deixar desligada");
  });

  it("ativa: pede senha e código para desativar", async () => {
    m.user.totpEnabled = true;
    m.user.totpSecret = encrypt(generateTotpSecret());
    const html = renderToStaticMarkup(await TwoFactorPage({ searchParams: sp({ ativada: "1" }) }));
    expect(html).toContain("está ativa");
    expect(html).toContain("Desativar verificação em duas etapas");
    expect(html).not.toMatch(/<img/);
    expect(names(html)).toEqual(expect.arrayContaining(["code", "password"]));
  });
});

describe("/seguranca/acessos", () => {
  it("mostra histórico traduzido com IP mascarado", async () => {
    m.prisma.loginEvent.findMany.mockResolvedValue([
      { id: "e1", createdAt: new Date(), success: false, reason: "BAD_PASSWORD", ip: "189.45.123.200", userAgent: IPHONE },
      { id: "e2", createdAt: new Date(), success: true, reason: "PASSWORD_OK", ip: "2804:14c:5b:8000::1", userAgent: null },
    ]);
    m.prisma.auditLog.findMany.mockResolvedValue([{ id: "a1", action: "PASSWORD", summary: "Senha alterada", createdAt: new Date() }]);
    const html = renderToStaticMarkup(await AccessPage({ searchParams: sp({ saiu: "1" }) }));
    expect(html).toContain("Senha errada");
    expect(html).toContain("Entrada com senha");
    expect(html).toContain("189.45.***.***");
    expect(html).not.toContain("189.45.123.200");
    expect(html).toContain("2804:14c:****:****");
    expect(html).toContain("iPhone · Safari");
    expect(html).toContain("Aparelho desconhecido");
    expect(html).toContain("Sair de todos os outros aparelhos");
    expect(html).toContain("Os outros aparelhos saíram da conta");
    expect(html).toContain("Senha trocada");
    // rodapés contam o que aparece de verdade (sem "Os 20" fixo)
    expect(html).toContain("Os 2 acessos mais recentes, no horário de Brasília.");
    expect(html).toContain("A mudança mais recente.");
    expect(html).not.toContain("Os 20 acessos");
  });

  it("explica quando ainda não há histórico", async () => {
    const html = renderToStaticMarkup(await AccessPage({ searchParams: sp({}) }));
    expect(html).toContain("Ainda não há acessos registrados");
    expect(html).toContain("Nenhuma mudança ainda");
  });
});

describe("/seguranca/privacidade", () => {
  it("explica exatamente o que vai para a IA e oferece baixar os dados", async () => {
    const html = renderToStaticMarkup(await PrivacyPage());
    expect(html).toContain("os números do período e trechos do diário");
    expect(html).toContain("sem o nome da criança");
    expect(html).toContain("Vem desligado");
    expect(html).toContain("desativar a qualquer momento");
    expect(html).toContain('name="aiConsent" value="on"');
    expect(html).toContain('href="/api/exportar"');
    expect(html).toContain('href="/privacidade"');
    expect(html).toContain('href="/termos"');
  });

  it("com consentimento dado, oferece desativar", async () => {
    m.user.aiConsent = true;
    const html = renderToStaticMarkup(await PrivacyPage());
    expect(html).toContain('name="aiConsent" value="off"');
    expect(html).toContain("Desativar o resumo com IA");
  });
});

describe("/seguranca/excluir-conta", () => {
  it("lista as famílias que serão apagadas e as que a pessoa só deixa", async () => {
    m.prisma.membership.findMany.mockResolvedValue([
      {
        familyId: "f1",
        role: "OWNER",
        family: {
          name: "Família do Theo",
          members: [{ userId: "ana", role: "OWNER" }, { userId: "vo", role: "EDITOR" }],
          children: [{ name: "Theo" }, { name: "Bia" }],
        },
      },
      {
        familyId: "f2",
        role: "EDITOR",
        family: { name: "Família da Lua", members: [{ userId: "mae", role: "OWNER" }, { userId: "ana", role: "EDITOR" }], children: [] },
      },
    ]);
    const html = renderToStaticMarkup(await DeleteAccountPage());
    expect(html).toContain("Esta família será apagada inteira");
    expect(html).toContain("Família do Theo");
    expect(html).toContain("Crianças: Theo, Bia");
    expect(html).toContain("1 outra pessoa vai perder o acesso.");
    expect(html).toContain("Nesta família, você só sai");
    expect(html).toContain("Família da Lua");
    expect(html).toContain('name="familiesToDelete" value="f1"');
    expect(names(html)).toEqual(expect.arrayContaining(["password", "confirmation"]));
    expect(html).toContain("digite EXCLUIR");
  });
});

describe("demais telas", () => {
  it("conta, senha e código de recuperação renderizam com os campos certos", async () => {
    const conta = renderToStaticMarkup(await AccountPage());
    expect(names(conta)).toEqual(expect.arrayContaining(["name", "email", "password", "theme"]));
    expect(conta).toContain("ana@exemplo.com");

    const senha = renderToStaticMarkup(await ChangePasswordPage());
    expect(names(senha)).toEqual(["currentPassword", "newPassword", "confirmPassword"]);
    expect(senha).toContain("todos os outros aparelhos saem da conta");

    const codigo = renderToStaticMarkup(await RecoveryCodePage());
    expect(codigo).toContain("Gerar meu código de recuperação");
  });
});
