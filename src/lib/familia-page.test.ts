import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

/*
 * Página /familia (sem banco): avisos depois de remover alguém, inclusive
 * quando o link da agenda no celular foi trocado.
 */

await vi.hoisted(async () => {
  const React = await import("react");
  (globalThis as unknown as { React: typeof React }).React = React;
});

const m = vi.hoisted(() => ({
  ctx: {
    user: { id: "ana", name: "Ana Paula" },
    family: { id: "fam1", name: "Família de Theo", calendarToken: "Zz9Yy8Xx7Ww6Vv5Uu4Tt3Ss2Rr1Qq0Pp_-AbCd" },
    role: "OWNER",
    canEdit: true,
    isOwner: true,
    families: [{ id: "fam1", name: "Família de Theo", role: "OWNER" }],
  },
  prisma: {
    membership: { findMany: vi.fn() },
    invite: { findMany: vi.fn() },
    auditLog: { findMany: vi.fn() },
    user: { findMany: vi.fn() },
  },
}));

vi.mock("@/lib/db", () => ({ prisma: m.prisma }));
vi.mock("@/lib/access", () => ({ requireFamily: vi.fn(async () => m.ctx) }));
vi.mock("@/actions/familia", () => ({
  leaveFamily: vi.fn(),
  renameFamily: vi.fn(),
  revokeInvite: vi.fn(),
  changeMemberRole: vi.fn(),
  removeMember: vi.fn(),
  createInvite: vi.fn(),
}));
vi.mock("@/actions/context", () => ({ switchFamily: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), usePathname: () => "/familia" }));

import FamilyPage from "@/app/(app)/familia/page";

const sp = <T extends object>(v: T) => Promise.resolve(v);

beforeEach(() => {
  vi.clearAllMocks();
  m.prisma.membership.findMany.mockResolvedValue([
    { id: "m-ana", userId: "ana", role: "OWNER", relation: "MAE", createdAt: new Date("2026-01-01T12:00:00Z"), user: { name: "Ana Paula" } },
  ]);
  m.prisma.invite.findMany.mockResolvedValue([]);
  m.prisma.auditLog.findMany.mockResolvedValue([]);
  m.prisma.user.findMany.mockResolvedValue([]);
});

describe("/familia depois de remover alguém", () => {
  it("avisa que convites e links de relatório da pessoa foram cancelados", async () => {
    const html = renderToStaticMarkup(await FamilyPage({ searchParams: sp({ removido: "1" }) }));
    expect(html).toContain("Pessoa removida.");
    expect(html).toContain("Os convites e os links de relatório que ela tinha criado foram");
    expect(html).not.toContain("O link da agenda no celular mudou.");
  });

  it("quando o link do calendário foi trocado, pede para assinar de novo", async () => {
    const html = renderToStaticMarkup(await FamilyPage({ searchParams: sp({ removido: "1", agenda: "1" }) }));
    expect(html).toContain("O link da agenda no celular mudou.");
    expect(html).toContain("precisa assinar de novo");
    expect(html).toContain('href="/agenda/assinar"');
  });

  it("sair da família explica o que deixa de funcionar", async () => {
    m.prisma.membership.findMany.mockResolvedValue([
      { id: "m-ana", userId: "ana", role: "OWNER", relation: "MAE", createdAt: new Date("2026-01-01T12:00:00Z"), user: { name: "Ana Paula" } },
      { id: "m-bia", userId: "bia", role: "OWNER", relation: "AVO", createdAt: new Date("2026-01-02T12:00:00Z"), user: { name: "Bia" } },
    ]);
    const html = renderToStaticMarkup(await FamilyPage({ searchParams: sp({}) }));
    expect(html).toContain("Os links de relatório e os convites que você criou nesta família deixam de funcionar");
    expect(html).toContain("o link da agenda no celular é trocado");
  });
});
