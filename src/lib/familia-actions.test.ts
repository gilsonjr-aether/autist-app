import { beforeEach, describe, expect, it, vi } from "vitest";
import { sha256 } from "./crypto";

/*
 * Server actions de Família com banco e acesso simulados: papéis exigidos,
 * escopo pela família ativa, token guardado só como hash, regra do último
 * responsável principal e aceite de convite sem duplicar vínculo.
 */

const m = vi.hoisted(() => {
  class AccessError extends Error {}
  const ctx = {
    user: { id: "ana", name: "Ana Paula" },
    family: { id: "fam1", name: "Família de Theo", calendarToken: "x" },
    role: "OWNER",
    canEdit: true,
    isOwner: true,
    families: [],
  };
  const prisma = {
    family: { update: vi.fn(), findUnique: vi.fn() },
    invite: { count: vi.fn(), create: vi.fn(), updateMany: vi.fn(), findUnique: vi.fn() },
    shareLink: { updateMany: vi.fn() },
    membership: { findMany: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn(), delete: vi.fn(), create: vi.fn() },
    user: { update: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
  };
  return {
    AccessError,
    ctx,
    prisma,
    requireFamily: vi.fn(async (_min?: string) => ctx),
    requireUser: vi.fn(async () => ({ id: "novo", name: "Vó Maria", email: "maria@exemplo.com" })),
    destroySession: vi.fn(),
    audit: vi.fn(),
    revalidatePath: vi.fn(),
    cookieDelete: vi.fn(),
    headerValues: { "x-forwarded-proto": "https", host: "app.exemplo.com" } as Record<string, string | null>,
    redirect: vi.fn((url: string) => {
      const e = new Error("NEXT_REDIRECT") as Error & { digest: string };
      e.digest = `NEXT_REDIRECT;replace;${url};307;`;
      throw e;
    }),
  };
});

vi.mock("@/lib/access", () => ({
  ACTIVE_CHILD_COOKIE: "ca_child",
  AccessError: m.AccessError,
  requireFamily: m.requireFamily,
  actionError: (e: unknown) => {
    if (e instanceof m.AccessError) return { error: e.message };
    if (e && typeof e === "object" && "digest" in e) throw e;
    return { error: "Não foi possível salvar agora. Tente de novo em instantes." };
  },
}));
vi.mock("@/lib/auth", () => ({ requireUser: m.requireUser, destroySession: m.destroySession }));
vi.mock("@/lib/db", () => ({ prisma: m.prisma }));
vi.mock("@/lib/audit", () => ({ audit: m.audit }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ delete: m.cookieDelete, get: () => undefined, set: vi.fn() }),
  headers: async () => ({ get: (k: string) => m.headerValues[k] ?? null }),
}));

import {
  acceptInvite,
  changeMemberRole,
  createInvite,
  leaveFamily,
  removeMember,
  renameFamily,
  revokeInvite,
  signOutForInvite,
} from "@/actions/familia";

function form(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.append(k, v);
  return fd;
}

async function redirectOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    const d = (e as { digest?: string }).digest ?? "";
    if (d.startsWith("NEXT_REDIRECT")) return d.split(";")[2];
    throw e;
  }
  throw new Error("esperava redirect");
}

const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz012345";
/** Link do calendário ativo (token forte); o padrão antigo (cuid) não vale como link. */
const CAL_TOKEN = "Zz9Yy8Xx7Ww6Vv5Uu4Tt3Ss2Rr1Qq0Pp_-AbCd";

beforeEach(() => {
  vi.clearAllMocks();
  m.requireFamily.mockImplementation(async () => m.ctx);
  m.prisma.$transaction.mockImplementation(async (fn: (tx: typeof m.prisma) => unknown) => fn(m.prisma));
  m.prisma.invite.updateMany.mockResolvedValue({ count: 0 });
  m.prisma.shareLink.updateMany.mockResolvedValue({ count: 0 });
  m.prisma.family.findUnique.mockResolvedValue({ calendarToken: CAL_TOKEN });
  m.headerValues["x-forwarded-proto"] = "https";
  m.headerValues.host = "app.exemplo.com";
});

describe("renomear família", () => {
  it("exige OWNER e atualiza só a família ativa", async () => {
    const r = await renameFamily(undefined, form({ name: "  Família Azul  " }));
    expect(r).toEqual({ ok: "Nome da família atualizado." });
    expect(m.requireFamily).toHaveBeenCalledWith("OWNER");
    expect(m.prisma.family.update).toHaveBeenCalledWith({ where: { id: "fam1" }, data: { name: "Família Azul" } });
    expect(m.audit).toHaveBeenCalledWith(m.ctx, "UPDATE", "Family", "fam1", "Nome da família alterado");
  });

  it("nome vazio não chega no banco", async () => {
    const r = await renameFamily(undefined, form({ name: "   " }));
    expect(r?.error).toBeTruthy();
    expect(m.prisma.family.update).not.toHaveBeenCalled();
  });

  it("sem permissão vira mensagem", async () => {
    m.requireFamily.mockRejectedValueOnce(new m.AccessError("Você não tem permissão para fazer isso."));
    expect(await renameFamily(undefined, form({ name: "X" }))).toEqual({ error: "Você não tem permissão para fazer isso." });
  });
});

describe("criar convite", () => {
  beforeEach(() => {
    m.prisma.invite.count.mockResolvedValue(0);
    m.prisma.invite.create.mockResolvedValue({ id: "inv1" });
  });

  it("grava só o hash, vale 7 dias e devolve o link uma vez", async () => {
    const before = Date.now();
    const r = await createInvite(undefined, form({ label: "Vó Maria", relation: "AVO", role: "EDITOR" }));
    expect(m.requireFamily).toHaveBeenCalledWith("OWNER");
    expect(r?.error).toBeUndefined();
    const url = r!.url!;
    expect(url.startsWith("https://app.exemplo.com/convite/")).toBe(true);
    const token = url.split("/convite/")[1];
    const data = m.prisma.invite.create.mock.calls[0][0].data;
    expect(data.tokenHash).toBe(sha256(token));
    expect(JSON.stringify(data)).not.toContain(token);
    expect(data).toMatchObject({ familyId: "fam1", role: "EDITOR", relation: "AVO", label: "Vó Maria", createdById: "ana" });
    const days = (data.expiresAt.getTime() - before) / 86_400_000;
    expect(days).toBeGreaterThan(6.99);
    expect(days).toBeLessThan(7.01);
    expect(r!.whatsappUrl!.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(r!.whatsappUrl!)).toContain(url);
    // auditoria sem o nome de quem foi convidado
    const summary = m.audit.mock.calls[0][4] as string;
    expect(m.audit.mock.calls[0].slice(1, 4)).toEqual(["INVITE", "Invite", "inv1"]);
    expect(summary).not.toContain("Maria");
  });

  it("não convida como responsável principal", async () => {
    const r = await createInvite(undefined, form({ label: "Zé", role: "OWNER" }));
    expect(r?.error).toContain("Escolha o que a pessoa vai poder fazer");
    expect(m.prisma.invite.create).not.toHaveBeenCalled();
  });

  it("limite de convites pendentes", async () => {
    m.prisma.invite.count.mockResolvedValue(20);
    const r = await createInvite(undefined, form({ label: "Zé", role: "VIEWER" }));
    expect(r?.error).toContain("Já existem 20 convites");
    expect(m.prisma.invite.create).not.toHaveBeenCalled();
  });

  it("host estranho não vira link", async () => {
    m.headerValues.host = "evil.com/<x>";
    const r = await createInvite(undefined, form({ label: "Zé", role: "VIEWER" }));
    expect(r?.error).toContain("endereço do convite");
    expect(m.prisma.invite.create).not.toHaveBeenCalled();
  });
});

describe("cancelar convite", () => {
  it("só convites pendentes da família ativa", async () => {
    m.prisma.invite.updateMany.mockResolvedValue({ count: 1 });
    expect(await redirectOf(revokeInvite(form({ id: "inv1" })))).toBe("/familia?cancelado=1");
    expect(m.prisma.invite.updateMany.mock.calls[0][0].where).toEqual({
      id: "inv1",
      familyId: "fam1",
      usedAt: null,
      revokedAt: null,
    });
    expect(m.audit).toHaveBeenCalledWith(m.ctx, "REVOKE", "Invite", "inv1", "Convite cancelado");
  });

  it("convite de outra família ou já usado", async () => {
    m.prisma.invite.updateMany.mockResolvedValue({ count: 0 });
    expect(await redirectOf(revokeInvite(form({ id: "inv9" })))).toBe("/familia?erro=convite");
    expect(m.audit).not.toHaveBeenCalled();
  });

  it("sem permissão", async () => {
    m.requireFamily.mockRejectedValueOnce(new m.AccessError("Você não tem permissão para fazer isso."));
    expect(await redirectOf(revokeInvite(form({ id: "inv1" })))).toBe("/familia?erro=permissao");
  });
});

describe("mudar papel", () => {
  const members = [
    { id: "m-ana", userId: "ana", role: "OWNER", relation: "MAE" },
    { id: "m-pedro", userId: "pedro", role: "EDITOR", relation: "PAI" },
  ];

  it("não deixa a família sem responsável principal", async () => {
    m.prisma.membership.findMany.mockResolvedValue(members);
    const r = await changeMemberRole(undefined, form({ memberId: "m-ana", role: "EDITOR" }));
    expect(r?.error).toContain("pelo menos um responsável principal");
    expect(m.prisma.membership.update).not.toHaveBeenCalled();
  });

  it("muda o papel de outra pessoa em transação serializável", async () => {
    m.prisma.membership.findMany.mockResolvedValue(members);
    const r = await changeMemberRole(undefined, form({ memberId: "m-pedro", role: "VIEWER" }));
    expect(r?.ok).toContain("Só visualiza");
    expect(m.prisma.membership.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { familyId: "fam1" } }));
    expect(m.prisma.membership.update).toHaveBeenCalledWith({ where: { id: "m-pedro" }, data: { role: "VIEWER", relation: "PAI" } });
    expect(m.prisma.$transaction.mock.calls[0][1]).toEqual({ isolationLevel: "Serializable" });
    expect(m.audit).toHaveBeenCalledWith(m.ctx, "ROLE", "Membership", "pedro", "Papel alterado para só visualiza");
  });

  it("pessoa de outra família não é encontrada", async () => {
    m.prisma.membership.findMany.mockResolvedValue(members);
    const r = await changeMemberRole(undefined, form({ memberId: "m-intruso", role: "OWNER" }));
    expect(r?.error).toContain("não faz mais parte");
    expect(m.prisma.membership.update).not.toHaveBeenCalled();
  });

  it("papel inventado é recusado", async () => {
    m.prisma.membership.findMany.mockResolvedValue(members);
    const r = await changeMemberRole(undefined, form({ memberId: "m-pedro", role: "ADMIN" }));
    expect(r?.error).toBe("Escolha um papel válido.");
  });

  it("tirar o acesso de editar cancela os links de relatório dela e troca o link do calendário, na transação", async () => {
    m.prisma.membership.findMany.mockResolvedValue(members);
    m.prisma.shareLink.updateMany.mockResolvedValue({ count: 2 });
    const r = await changeMemberRole(undefined, form({ memberId: "m-pedro", role: "VIEWER" }));
    expect(m.prisma.shareLink.updateMany).toHaveBeenCalledWith({
      where: { createdById: "pedro", child: { familyId: "fam1" }, revokedAt: null, expiresAt: { gt: expect.any(Date) } },
      data: { revokedAt: expect.any(Date) },
    });
    expect(m.prisma.family.findUnique).toHaveBeenCalledWith({ where: { id: "fam1" }, select: { calendarToken: true } });
    const cal = m.prisma.family.update.mock.calls[0][0];
    expect(cal.where).toEqual({ id: "fam1" });
    expect(cal.data.calendarToken).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(cal.data.calendarToken).not.toBe(CAL_TOKEN);
    // EDITOR não convida: nada de convites para cancelar
    expect(m.prisma.invite.updateMany).not.toHaveBeenCalled();
    expect(r?.ok).toContain("2 links de relatório criados por essa pessoa foram cancelados.");
    expect(r?.ok).toContain("assinar de novo");
    expect(m.audit).toHaveBeenCalledWith(m.ctx, "REVOKE", "ShareLink", null, expect.stringContaining("2 links"));
    expect(m.audit).toHaveBeenCalledWith(m.ctx, "UPDATE", "Family", "fam1", expect.stringContaining("Link do calendário trocado"));
  });

  it("responsável que vira editor perde só os convites pendentes que criou", async () => {
    m.prisma.membership.findMany.mockResolvedValue([...members, { id: "m-bia", userId: "bia", role: "OWNER", relation: "AVO" }]);
    m.prisma.invite.updateMany.mockResolvedValue({ count: 1 });
    const r = await changeMemberRole(undefined, form({ memberId: "m-bia", role: "EDITOR" }));
    expect(m.prisma.invite.updateMany).toHaveBeenCalledWith({
      where: { familyId: "fam1", createdById: "bia", usedAt: null, revokedAt: null, expiresAt: { gt: expect.any(Date) } },
      data: { revokedAt: expect.any(Date) },
    });
    expect(m.prisma.shareLink.updateMany).not.toHaveBeenCalled();
    expect(m.prisma.family.update).not.toHaveBeenCalled();
    expect(r?.ok).toBe("Pronto: agora “Pode registrar e editar”. 1 convite criado por essa pessoa foi cancelado.");
  });

  it("promover ou mudar só a relação não cancela nada", async () => {
    m.prisma.membership.findMany.mockResolvedValue(members);
    expect((await changeMemberRole(undefined, form({ memberId: "m-pedro", role: "OWNER" })))?.ok).toBe(
      "Pronto: agora “Responsável principal”."
    );
    expect((await changeMemberRole(undefined, form({ memberId: "m-pedro", role: "EDITOR", relation: "TIO" })))?.ok).toBe(
      "Relação atualizada."
    );
    expect(m.prisma.invite.updateMany).not.toHaveBeenCalled();
    expect(m.prisma.shareLink.updateMany).not.toHaveBeenCalled();
    expect(m.prisma.family.update).not.toHaveBeenCalled();
  });

  it("família sem link do calendário: nada a trocar", async () => {
    m.prisma.membership.findMany.mockResolvedValue(members);
    m.prisma.family.findUnique.mockResolvedValue({ calendarToken: "ckx1abcd0000qwerty12345" });
    const r = await changeMemberRole(undefined, form({ memberId: "m-pedro", role: "VIEWER" }));
    expect(m.prisma.family.update).not.toHaveBeenCalled();
    expect(r?.ok).toBe("Pronto: agora “Só visualiza”.");
  });
});

describe("remover pessoa", () => {
  const members = [
    { id: "m-ana", userId: "ana", role: "OWNER" },
    { id: "m-pedro", userId: "pedro", role: "EDITOR" },
  ];

  it("remove, cancela convites e links dela, troca o calendário e limpa a família ativa dela", async () => {
    m.prisma.membership.findMany.mockResolvedValue(members);
    m.prisma.shareLink.updateMany.mockResolvedValue({ count: 1 });
    expect(await redirectOf(removeMember(undefined, form({ memberId: "m-pedro" })))).toBe("/familia?removido=1&agenda=1");
    expect(m.prisma.shareLink.updateMany.mock.calls[0][0].where).toMatchObject({
      createdById: "pedro",
      child: { familyId: "fam1" },
      revokedAt: null,
    });
    expect(m.prisma.family.update.mock.calls[0][0].data.calendarToken).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(m.audit).toHaveBeenCalledWith(m.ctx, "UPDATE", "Family", "fam1", expect.stringContaining("Link do calendário trocado"));
    expect(m.requireFamily).toHaveBeenCalledWith("OWNER");
    expect(m.prisma.membership.delete).toHaveBeenCalledWith({ where: { id: "m-pedro" } });
    expect(m.prisma.invite.updateMany.mock.calls[0][0].where).toMatchObject({ familyId: "fam1", createdById: "pedro" });
    expect(m.prisma.user.updateMany).toHaveBeenCalledWith({
      where: { id: "pedro", activeFamilyId: "fam1" },
      data: { activeFamilyId: null },
    });
    expect(m.audit).toHaveBeenCalledWith(m.ctx, "REMOVE", "Membership", "pedro", "Pessoa removida da família");
  });

  it("quem só visualiza nunca viu o link do calendário: a família não precisa assinar de novo", async () => {
    m.prisma.membership.findMany.mockResolvedValue([...members, { id: "m-lu", userId: "lu", role: "VIEWER" }]);
    expect(await redirectOf(removeMember(undefined, form({ memberId: "m-lu" })))).toBe("/familia?removido=1");
    expect(m.prisma.shareLink.updateMany).toHaveBeenCalled();
    expect(m.prisma.family.findUnique).not.toHaveBeenCalled();
    expect(m.prisma.family.update).not.toHaveBeenCalled();
  });

  it("se algo falha na transação, nada é cancelado pela metade (tudo dentro do $transaction)", async () => {
    m.prisma.membership.findMany.mockResolvedValue(members);
    m.prisma.$transaction.mockImplementationOnce(async (fn: (tx: typeof m.prisma) => unknown) => {
      const tx = { ...m.prisma, shareLink: { updateMany: vi.fn().mockRejectedValue(new Error("falhou")) } };
      return fn(tx as typeof m.prisma);
    });
    const r = await removeMember(undefined, form({ memberId: "m-pedro" }));
    expect(r?.error).toBeTruthy();
    expect(m.prisma.shareLink.updateMany).not.toHaveBeenCalled();
    expect(m.audit).not.toHaveBeenCalled();
  });

  it("não remove a si mesma", async () => {
    m.prisma.membership.findMany.mockResolvedValue(members);
    const r = await removeMember(undefined, form({ memberId: "m-ana" }));
    expect(r?.error).toContain("Sair da família");
    expect(m.prisma.membership.delete).not.toHaveBeenCalled();
  });
});

describe("sair da família", () => {
  it("último responsável não sai", async () => {
    m.prisma.membership.findMany.mockResolvedValue([
      { id: "m-ana", userId: "ana", role: "OWNER" },
      { id: "m-pedro", userId: "pedro", role: "EDITOR" },
    ]);
    const r = await leaveFamily(undefined, form({ familyId: "fam1" }));
    expect(r?.error).toContain("Só você é responsável principal");
    expect(m.prisma.membership.delete).not.toHaveBeenCalled();
  });

  it("família ativa diferente da tela não sai", async () => {
    const r = await leaveFamily(undefined, form({ familyId: "outra" }));
    expect(r?.error).toContain("mudou em outra tela");
    expect(m.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("sai, troca para outra família e audita", async () => {
    m.prisma.membership.findMany.mockResolvedValue([
      { id: "m-ana", userId: "ana", role: "OWNER" },
      { id: "m-bia", userId: "bia", role: "OWNER" },
    ]);
    m.prisma.membership.findFirst.mockResolvedValue({ familyId: "fam2" });
    m.prisma.shareLink.updateMany.mockResolvedValue({ count: 1 });
    expect(await redirectOf(leaveFamily(undefined, form({ familyId: "fam1" })))).toBe("/");
    // o que ela criou nesta família deixa de funcionar, e o link do calendário muda para quem fica
    expect(m.prisma.invite.updateMany.mock.calls[0][0].where).toMatchObject({ familyId: "fam1", createdById: "ana" });
    expect(m.prisma.shareLink.updateMany.mock.calls[0][0].where).toMatchObject({ createdById: "ana", child: { familyId: "fam1" } });
    expect(m.prisma.family.update.mock.calls[0][0].where).toEqual({ id: "fam1" });
    expect(m.audit).toHaveBeenCalledWith(m.ctx, "REVOKE", "ShareLink", null, expect.stringContaining("1 link"));
    expect(m.requireFamily).toHaveBeenCalledWith();
    expect(m.prisma.membership.delete).toHaveBeenCalledWith({ where: { id: "m-ana" } });
    expect(m.prisma.user.update).toHaveBeenCalledWith({ where: { id: "ana" }, data: { activeFamilyId: "fam2" } });
    expect(m.audit).toHaveBeenCalledWith(m.ctx, "LEAVE", "Membership", "ana", "Saiu da família");
    expect(m.cookieDelete).toHaveBeenCalledWith("ca_child");
  });
});

describe("aceitar convite", () => {
  const valid = {
    id: "inv1",
    familyId: "fam1",
    role: "EDITOR",
    relation: "AVO",
    usedAt: null,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 86_400_000),
  };

  it("token malformado nem consulta o banco", async () => {
    const r = await acceptInvite(undefined, form({ token: "../x" }));
    expect(r?.error).toContain("Convite não encontrado");
    expect(m.prisma.invite.findUnique).not.toHaveBeenCalled();
  });

  it("entra com o papel do convite, marca como usado e ativa a família", async () => {
    m.prisma.invite.findUnique.mockResolvedValue(valid);
    m.prisma.membership.findUnique.mockResolvedValue(null);
    m.prisma.invite.updateMany.mockResolvedValue({ count: 1 });
    expect(await redirectOf(acceptInvite(undefined, form({ token: TOKEN })))).toBe("/");
    expect(m.prisma.invite.findUnique.mock.calls[0][0].where).toEqual({ tokenHash: sha256(TOKEN) });
    expect(m.prisma.invite.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: "inv1", usedAt: null, revokedAt: null },
      data: { usedById: "novo" },
    });
    expect(m.prisma.membership.create).toHaveBeenCalledWith({
      data: { userId: "novo", familyId: "fam1", role: "EDITOR", relation: "AVO" },
    });
    expect(m.prisma.user.update).toHaveBeenCalledWith({ where: { id: "novo" }, data: { activeFamilyId: "fam1" } });
    expect(m.audit.mock.calls[0][0]).toMatchObject({ family: { id: "fam1" } });
    expect(m.audit.mock.calls[0].slice(1, 4)).toEqual(["JOIN", "Membership", "novo"]);
    expect(m.cookieDelete).toHaveBeenCalledWith("ca_child");
  });

  it("papel estranho no banco vira só visualiza", async () => {
    m.prisma.invite.findUnique.mockResolvedValue({ ...valid, role: "OWNER" });
    m.prisma.membership.findUnique.mockResolvedValue(null);
    m.prisma.invite.updateMany.mockResolvedValue({ count: 1 });
    await redirectOf(acceptInvite(undefined, form({ token: TOKEN })));
    expect(m.prisma.membership.create.mock.calls[0][0].data.role).toBe("VIEWER");
  });

  it("quem já participa não duplica nem gasta o convite", async () => {
    m.prisma.invite.findUnique.mockResolvedValue(valid);
    m.prisma.membership.findUnique.mockResolvedValue({ id: "m-x" });
    expect(await redirectOf(acceptInvite(undefined, form({ token: TOKEN })))).toBe("/");
    expect(m.prisma.membership.create).not.toHaveBeenCalled();
    expect(m.prisma.invite.updateMany).not.toHaveBeenCalled();
    expect(m.audit).not.toHaveBeenCalled();
  });

  it("expirado, cancelado e usado", async () => {
    m.prisma.membership.findUnique.mockResolvedValue(null);
    m.prisma.invite.findUnique.mockResolvedValueOnce({ ...valid, expiresAt: new Date(Date.now() - 1000) });
    expect((await acceptInvite(undefined, form({ token: TOKEN })))?.error).toContain("expirou");
    m.prisma.invite.findUnique.mockResolvedValueOnce({ ...valid, revokedAt: new Date() });
    expect((await acceptInvite(undefined, form({ token: TOKEN })))?.error).toContain("cancelado");
    m.prisma.invite.findUnique.mockResolvedValueOnce({ ...valid, usedAt: new Date() });
    expect((await acceptInvite(undefined, form({ token: TOKEN })))?.error).toContain("já foi usado");
    expect(m.prisma.membership.create).not.toHaveBeenCalled();
  });

  it("dois aceites ao mesmo tempo: só um leva", async () => {
    m.prisma.invite.findUnique.mockResolvedValue(valid);
    m.prisma.membership.findUnique.mockResolvedValue(null);
    m.prisma.invite.updateMany.mockResolvedValue({ count: 0 });
    const r = await acceptInvite(undefined, form({ token: TOKEN }));
    expect(r?.error).toContain("já foi usado");
    expect(m.prisma.membership.create).not.toHaveBeenCalled();
  });
});

describe("não é você?", () => {
  it("sai e volta para o mesmo convite; token estranho vai para o login", async () => {
    expect(await redirectOf(signOutForInvite(form({ token: TOKEN })))).toBe(`/convite/${TOKEN}`);
    expect(m.destroySession).toHaveBeenCalled();
    expect(await redirectOf(signOutForInvite(form({ token: "//evil.com" })))).toBe("/login");
  });
});
