import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { requireUser, type CurrentUser } from "./auth";

/*
 * Controle de acesso. Todo dado de cuidado pertence a uma família; quem
 * acessa precisa ser membro. Papéis:
 *   OWNER  — dona/dono: tudo, inclusive convidar e excluir a família
 *   EDITOR — registra e edita (pai, avó, cuidadora)
 *   VIEWER — só lê (terapeuta, professora)
 *
 * REGRA DE OURO: nenhuma consulta a dados de criança/família sem passar por
 * requireFamily()/requireChild(). Sempre filtre por familyId/childId daqui.
 */

export type Role = "OWNER" | "EDITOR" | "VIEWER";
const RANK: Record<Role, number> = { VIEWER: 1, EDITOR: 2, OWNER: 3 };

export class AccessError extends Error {
  constructor(message = "Você não tem permissão para fazer isso.") {
    super(message);
    this.name = "AccessError";
  }
}

export function hasRole(role: string, min: Role): boolean {
  return (RANK[role as Role] ?? 0) >= RANK[min];
}

export const ACTIVE_CHILD_COOKIE = "ca_child";

export type FamilyContext = {
  user: CurrentUser;
  family: { id: string; name: string; calendarToken: string };
  role: Role;
  canEdit: boolean;
  isOwner: boolean;
  /** Todas as famílias de que o usuário participa (para trocar). */
  families: { id: string; name: string; role: Role }[];
};

/**
 * Família ativa do usuário logado. Sem nenhuma família ainda, manda para o
 * onboarding. `cache` evita repetir a consulta no layout e na página.
 */
export const getFamilyContext = cache(async (): Promise<FamilyContext> => {
  const user = await requireUser();
  const memberships = await prisma.membership.findMany({
    where: { userId: user.id },
    include: { family: true },
    orderBy: { createdAt: "asc" },
  });
  if (memberships.length === 0) redirect("/boas-vindas");
  const active = memberships.find((m) => m.familyId === user.activeFamilyId) ?? memberships[0];
  const role = active.role as Role;
  return {
    user,
    family: { id: active.family.id, name: active.family.name, calendarToken: active.family.calendarToken },
    role,
    canEdit: hasRole(role, "EDITOR"),
    isOwner: role === "OWNER",
    families: memberships.map((m) => ({ id: m.family.id, name: m.family.name, role: m.role as Role })),
  };
});

/** Use em páginas e actions. Lança AccessError se o papel não basta. */
export async function requireFamily(min: Role = "VIEWER"): Promise<FamilyContext> {
  const ctx = await getFamilyContext();
  if (!hasRole(ctx.role, min)) throw new AccessError();
  return ctx;
}

/** Crianças (não arquivadas) da família ativa. */
export const getChildren = cache(async (familyId: string) => {
  return prisma.child.findMany({
    where: { familyId, archivedAt: null },
    orderBy: { createdAt: "asc" },
  });
});

export type ChildRow = Awaited<ReturnType<typeof getChildren>>[number];

/**
 * Criança selecionada no topo do app (cookie), validada contra a família.
 * Retorna null se a família ainda não cadastrou nenhuma criança.
 */
export async function getActiveChild(ctx: FamilyContext): Promise<ChildRow | null> {
  const children = await getChildren(ctx.family.id);
  if (children.length === 0) return null;
  const store = await cookies();
  const wanted = store.get(ACTIVE_CHILD_COOKIE)?.value;
  return children.find((c) => c.id === wanted) ?? children[0];
}

/** Como getActiveChild, mas manda cadastrar uma criança quando não há nenhuma. */
export async function requireActiveChild(min: Role = "VIEWER") {
  const ctx = await requireFamily(min);
  const child = await getActiveChild(ctx);
  if (!child) redirect("/crianca/nova");
  return { ctx, child };
}

/**
 * Garante que a criança pertence à família ativa e que o papel basta.
 * Use SEMPRE que um id de criança vier de formulário/URL.
 */
export async function requireChild(childId: string, min: Role = "VIEWER") {
  const ctx = await requireFamily(min);
  const child = await prisma.child.findFirst({ where: { id: childId, familyId: ctx.family.id } });
  if (!child) throw new AccessError("Criança não encontrada nesta família.");
  // Criança arquivada fica só para leitura; reativar/excluir é da responsável (OWNER).
  if (child.archivedAt && min === "EDITOR") {
    throw new AccessError("Esta criança está arquivada. Para registrar algo, a responsável principal precisa reativá-la.");
  }
  return { ctx, child };
}

/** Resultado padrão das server actions usadas com useActionState. */
export type ActionState = { error?: string; ok?: string } | undefined;

/** Converte erros conhecidos em mensagem amigável para a tela. */
export function actionError(e: unknown): { error: string } {
  if (e instanceof AccessError) return { error: e.message };
  if (e && typeof e === "object" && "digest" in e && String((e as { digest?: string }).digest).startsWith("NEXT_REDIRECT")) {
    throw e; // deixa o redirect do Next acontecer
  }
  console.error(e);
  return { error: "Não foi possível salvar agora. Tente de novo em instantes." };
}
