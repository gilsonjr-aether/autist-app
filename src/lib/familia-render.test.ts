import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { sha256 } from "./crypto";

/*
 * Render de Família (sem banco): formulário de convite, linha de pessoa,
 * atividade e a página pública /convite/[token] em cada situação.
 */

await vi.hoisted(async () => {
  const React = await import("react");
  (globalThis as unknown as { React: typeof React }).React = React;
});

const m = vi.hoisted(() => ({
  prisma: { invite: { findUnique: vi.fn() }, membership: { findUnique: vi.fn() } },
  getCurrentUser: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ prisma: m.prisma }));
vi.mock("@/lib/auth", () => ({
  getCurrentUser: m.getCurrentUser,
  hasDatabase: () => true,
  requireUser: vi.fn(),
  destroySession: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { InviteForm } from "@/components/familia/invite-form";
import { MemberRow, removeMemberMessage } from "@/components/familia/member-row";
import { ActivityList } from "@/components/familia/activity-list";
import InvitePage from "@/app/convite/[token]/page";

const names = (html: string) => [...html.matchAll(/name="([^"]+)"/g)].map((x) => x[1]);
const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz012345";

describe("convidar", () => {
  it("formulário com nome, relação e papel (sem responsável principal)", () => {
    const html = renderToStaticMarkup(h(InviteForm, { familyName: "Família de Theo" }));
    const n = names(html);
    expect(n).toContain("label");
    expect(n).toContain("relation");
    expect(n.filter((x) => x === "role")).toHaveLength(2);
    expect(html).toContain('value="EDITOR"');
    expect(html).toContain('value="VIEWER"');
    expect(html).not.toContain('value="OWNER"');
    expect(html).toContain("Pode registrar e editar");
    expect(html).toContain("Só visualiza");
    expect(html).toContain("7 dias");
  });
});

describe("pessoas", () => {
  const member = { id: "m1", userId: "u1", name: "Pedro Lima", role: "EDITOR", relation: "PAI", createdAt: new Date("2026-09-01T12:00:00Z") };

  it("quem não gerencia só vê nome, relação e papel", () => {
    const html = renderToStaticMarkup(h(MemberRow, { member, isMe: false, manage: false, isLastOwner: false }));
    expect(html).toContain("Pedro Lima");
    expect(html).toContain("Pai · Pode registrar e editar");
    expect(html).not.toContain("<form");
    expect(html).not.toContain("Gerenciar");
  });

  it("responsável vê mudar papel e remover", () => {
    const html = renderToStaticMarkup(h(MemberRow, { member, isMe: false, manage: true, isLastOwner: false }));
    const n = names(html);
    expect(n).toEqual(expect.arrayContaining(["memberId", "role", "relation"]));
    expect(html).toContain("Remover da família");
    expect(html).toContain(">Salvar</button>");
  });

  it("remover avisa o que deixa de funcionar junto (calendário só quando há link e a pessoa edita)", () => {
    const comLink = removeMemberMessage(member, true);
    expect(comLink).toContain("Remover Pedro Lima da família?");
    expect(comLink).toContain("Os convites e os links de relatório que ela criou serão cancelados.");
    expect(comLink).toContain("O link da agenda no celular será trocado");
    expect(removeMemberMessage(member, false)).not.toContain("link da agenda");
    expect(removeMemberMessage({ ...member, role: "VIEWER" }, true)).not.toContain("link da agenda");
  });

  it("último responsável: papel travado e sem remover a si mesma", () => {
    const html = renderToStaticMarkup(
      h(MemberRow, { member: { ...member, role: "OWNER", relation: "MAE" }, isMe: true, manage: true, isLastOwner: true })
    );
    expect(html).toMatch(/<select[^>]*name="role"[^>]*disabled=""/);
    expect(html).toContain('type="hidden" name="role" value="OWNER"');
    expect(html).not.toContain("Remover da família");
    expect(html).toContain("você");
  });
});

describe("atividade", () => {
  it("frase com quem fez, o quê e quando", () => {
    const now = new Date("2026-10-07T15:00:00Z");
    const html = renderToStaticMarkup(
      h(ActivityList, {
        now,
        items: [
          { id: "a1", actorName: "Ana", action: "CREATE", entity: "LogEntry", targetName: null, targetIsYou: false, summary: "Registro de crise", createdAt: new Date("2026-10-07T13:00:00Z") },
          { id: "a2", actorName: "Ana", action: "ROLE", entity: "Membership", targetName: "Pedro", targetIsYou: false, summary: null, createdAt: new Date("2026-09-01T13:00:00Z") },
        ],
      })
    );
    expect(html).toContain("<strong class=\"font-semibold\">Ana</strong> adicionou um registro do diário");
    expect(html).toContain("Hoje, 10:00</time> · Registro de crise");
    expect(html).toContain("mudou o papel de Pedro");
    expect(html).toContain("01/09/2026 10:00");
  });

  it("rodapé com a contagem certa (singular e plural)", () => {
    const now = new Date("2026-10-07T15:00:00Z");
    const item = (id: string) => ({
      id,
      actorName: "Ana",
      action: "CREATE",
      entity: "LogEntry",
      targetName: null,
      targetIsYou: false,
      summary: null,
      createdAt: new Date("2026-10-07T13:00:00Z"),
    });
    const one = renderToStaticMarkup(h(ActivityList, { now, items: [item("a1")] }));
    expect(one).toContain("A última ação de quem participa da família.");
    expect(one).not.toContain("últimas 1");
    const three = renderToStaticMarkup(h(ActivityList, { now, items: [item("a1"), item("a2"), item("a3")] }));
    expect(three).toContain("As últimas 3 ações de quem participa da família.");
  });

  it("vazio explica para que serve", () => {
    const html = renderToStaticMarkup(h(ActivityList, { now: new Date(), items: [] }));
    expect(html).toContain("quem registrou, editou ou convidou");
  });
});

describe("página pública do convite", () => {
  const invite = {
    role: "VIEWER",
    relation: "TERAPEUTA",
    expiresAt: new Date(Date.now() + 3 * 86_400_000),
    usedAt: null,
    revokedAt: null,
    family: { id: "fam1", name: "Família de Theo" },
    createdBy: { name: "Ana Paula" },
  };
  const render = async (token = TOKEN) =>
    renderToStaticMarkup((await InvitePage({ params: Promise.resolve({ token }) })) as React.ReactElement);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("token malformado: mensagem amigável sem ir ao banco", async () => {
    const html = await render("<script>");
    expect(html).toContain("Convite não encontrado");
    expect(m.prisma.invite.findUnique).not.toHaveBeenCalled();
  });

  it("busca pelo hash e convida sem sessão: criar conta ou entrar voltando ao convite", async () => {
    m.prisma.invite.findUnique.mockResolvedValue(invite);
    m.getCurrentUser.mockResolvedValue(null);
    const html = await render();
    expect(m.prisma.invite.findUnique.mock.calls[0][0].where).toEqual({ tokenHash: sha256(TOKEN) });
    expect(html).toContain("Ana convidou você");
    expect(html).toContain("acompanhar a <strong>Família de Theo</strong> como alguém que só visualiza");
    expect(html).toContain(`/registro?next=${encodeURIComponent(`/convite/${TOKEN}`)}`);
    expect(html).toContain(`/login?next=${encodeURIComponent(`/convite/${TOKEN}`)}`);
    expect(html).not.toContain("Aceitar convite");
  });

  it("com sessão: aceitar com um toque e trocar de conta", async () => {
    m.prisma.invite.findUnique.mockResolvedValue(invite);
    m.getCurrentUser.mockResolvedValue({ id: "u9", name: "Dra. Lu", email: "lu@exemplo.com", activeFamilyId: null });
    m.prisma.membership.findUnique.mockResolvedValue(null);
    const html = await render();
    expect(html).toContain("Aceitar convite");
    expect(html).toContain(`name="token" value="${TOKEN}"`);
    expect(html).toContain("Não é você?");
  });

  it("quem já participa não vê aceitar", async () => {
    m.prisma.invite.findUnique.mockResolvedValue(invite);
    m.getCurrentUser.mockResolvedValue({ id: "ana", name: "Ana", email: "a@x.com", activeFamilyId: "fam1" });
    m.prisma.membership.findUnique.mockResolvedValue({ role: "OWNER" });
    const html = await render();
    expect(html).toContain("Você já faz parte desta família");
    expect(html).not.toContain("Aceitar convite");
  });

  it("expirado, cancelado, usado e inexistente", async () => {
    m.getCurrentUser.mockResolvedValue(null);
    m.prisma.invite.findUnique.mockResolvedValueOnce({ ...invite, expiresAt: new Date(Date.now() - 1000) });
    expect(await render()).toContain("Este convite expirou");
    m.prisma.invite.findUnique.mockResolvedValueOnce({ ...invite, revokedAt: new Date() });
    expect(await render()).toContain("Este convite foi cancelado");
    m.prisma.invite.findUnique.mockResolvedValueOnce({ ...invite, usedAt: new Date() });
    expect(await render()).toContain("Este convite já foi usado");
    m.prisma.invite.findUnique.mockResolvedValueOnce(null);
    const html = await render();
    expect(html).toContain("Convite não encontrado");
    expect(html).not.toContain("Família de Theo");
  });
});
