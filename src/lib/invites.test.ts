import { describe, expect, it } from "vitest";
import { parseLocalDateTime } from "./dates";
import {
  INVITE_DAYS,
  INVITE_ROLES,
  buildOrigin,
  inviteExpiry,
  inviteMessage,
  inviteProblemMessage,
  inviteRoleOf,
  inviteStatus,
  inviteUrl,
  inviteWhatsappUrl,
  isInviteRole,
  isPlausibleInviteToken,
  roleAs,
  roleLabel,
} from "./invites";

const NOW = parseLocalDateTime("2026-10-07", "12:00");

describe("papéis do convite", () => {
  it("convite só dá EDITOR ou VIEWER", () => {
    expect(INVITE_ROLES.map((r) => r.value)).toEqual(["EDITOR", "VIEWER"]);
    expect(isInviteRole("EDITOR")).toBe(true);
    expect(isInviteRole("OWNER")).toBe(false);
    expect(inviteRoleOf("EDITOR")).toBe("EDITOR");
    expect(inviteRoleOf("OWNER")).toBe("VIEWER");
    expect(inviteRoleOf(null)).toBe("VIEWER");
  });

  it("frases do papel", () => {
    expect(roleLabel("EDITOR")).toBe("Pode registrar e editar");
    expect(roleLabel("???")).toBe("Só visualiza");
    expect(roleAs("VIEWER")).toBe("alguém que só visualiza");
    expect(roleAs("x")).toBe("alguém que só visualiza");
  });
});

describe("validade e situação", () => {
  it("expira em 7 dias", () => {
    expect(INVITE_DAYS).toBe(7);
    expect(inviteExpiry(NOW).getTime() - NOW.getTime()).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it("situação: usado > cancelado > expirado > válido", () => {
    const future = new Date(NOW.getTime() + 1000);
    const past = new Date(NOW.getTime() - 1000);
    expect(inviteStatus({ usedAt: null, revokedAt: null, expiresAt: future }, NOW)).toBe("VALIDO");
    expect(inviteStatus({ usedAt: null, revokedAt: null, expiresAt: NOW }, NOW)).toBe("EXPIRADO");
    expect(inviteStatus({ usedAt: null, revokedAt: null, expiresAt: past }, NOW)).toBe("EXPIRADO");
    expect(inviteStatus({ usedAt: null, revokedAt: past, expiresAt: future }, NOW)).toBe("CANCELADO");
    expect(inviteStatus({ usedAt: past, revokedAt: past, expiresAt: past }, NOW)).toBe("USADO");
    expect(inviteProblemMessage("EXPIRADO")).toContain("expirou");
  });

  it("token plausível antes de ir ao banco", () => {
    expect(isPlausibleInviteToken("AbCdEfGhIjKlMnOpQrStUvWxYz012345")).toBe(true);
    expect(isPlausibleInviteToken("abc_DEF-123456789")).toBe(true);
    expect(isPlausibleInviteToken("curto")).toBe(false);
    expect(isPlausibleInviteToken("../../etc/passwd/aaaaaaaaaa")).toBe(false);
    expect(isPlausibleInviteToken("com espaço aaaaaaaaaaaaaa")).toBe(false);
    expect(isPlausibleInviteToken(null)).toBe(false);
    expect(isPlausibleInviteToken("a".repeat(129))).toBe(false);
  });
});

describe("link e mensagem", () => {
  it("origem a partir dos cabeçalhos", () => {
    expect(buildOrigin("https", "app.exemplo.com")).toBe("https://app.exemplo.com");
    expect(buildOrigin("https,http", "app.exemplo.com, outro")).toBe("https://app.exemplo.com");
    expect(buildOrigin(null, "localhost:3000")).toBe("http://localhost:3000");
    expect(buildOrigin(null, "app.exemplo.com")).toBe("https://app.exemplo.com");
    expect(buildOrigin("javascript", "app.exemplo.com")).toBe("https://app.exemplo.com");
    expect(buildOrigin("https", "evil.com/<script>")).toBeNull();
    expect(buildOrigin("https", "evil.com@x")).toBeNull();
    expect(buildOrigin("https", null)).toBeNull();
  });

  it("endereço do convite", () => {
    expect(inviteUrl("https://app.exemplo.com", "TOKEN_abc-123456")).toBe("https://app.exemplo.com/convite/TOKEN_abc-123456");
  });

  it("mensagem com quem convidou, família, acesso, validade e link", () => {
    const url = "https://app.exemplo.com/convite/TOKEN_abc-123456";
    const msg = inviteMessage({
      label: "Vó Maria",
      inviterName: "Ana Paula Souza",
      familyName: "Família de Theo",
      role: "EDITOR",
      url,
      expiresAt: inviteExpiry(NOW),
    });
    expect(msg.startsWith("Oi, Vó Maria! Ana convidou você para acompanhar a Família de Theo")).toBe(true);
    expect(msg).toContain("registrar o dia a dia");
    expect(msg).toContain("vale até 14/10");
    expect(msg.endsWith(url)).toBe(true);
    const viewer = inviteMessage({ inviterName: "Ana", familyName: "Família de Theo", role: "VIEWER", url, expiresAt: NOW });
    expect(viewer.startsWith("Oi! Ana")).toBe(true);
    expect(viewer).toContain("só visualizando");
  });

  it("WhatsApp sem número, texto codificado", () => {
    expect(inviteWhatsappUrl("Oi!\nlink: https://x.y/convite/a?b=c&d")).toBe(
      "https://wa.me/?text=" + encodeURIComponent("Oi!\nlink: https://x.y/convite/a?b=c&d")
    );
  });
});
