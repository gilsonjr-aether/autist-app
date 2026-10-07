"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ACTIVE_CHILD_COOKIE, actionError, requireChild, requireFamily, type ActionState } from "@/lib/access";
import { encryptOpt } from "@/lib/crypto";
import { audit } from "@/lib/audit";
import { parseForm } from "@/lib/forms";
import { childFormSchema, childPlainColumns, validateChildDates, type ChildFormInput } from "@/lib/crianca-profile";
import { idStr } from "@/lib/saude-forms";

/*
 * Criança: cadastrar outra, editar a ficha, arquivar, restaurar e excluir.
 * Editar e cadastrar exigem EDITOR; arquivar/restaurar/excluir é gestão da
 * família (OWNER). A criança é sempre conferida contra a família ativa.
 */

/** Limite de crianças ativas por família (evita cadastro em massa por engano). */
const MAX_CHILDREN = 12;

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
};

/** Textos longos da ficha, sempre cifrados. */
function encryptedColumns(d: ChildFormInput) {
  return {
    likes: encryptOpt(d.likes),
    dislikes: encryptOpt(d.dislikes),
    sensory: encryptOpt(d.sensory),
    calming: encryptOpt(d.calming),
    communicationTips: encryptOpt(d.communicationTips),
    allergies: encryptOpt(d.allergies),
    healthNotes: encryptOpt(d.healthNotes),
    healthPlan: encryptOpt(d.healthPlan),
  };
}

/** Nome e símbolo aparecem no topo de todas as telas. */
function revalidateChild() {
  revalidatePath("/", "layout");
}

async function setActiveChild(childId: string) {
  const store = await cookies();
  store.set(ACTIVE_CHILD_COOKIE, childId, COOKIE_OPTS);
}

const childIdSchema = z.object({ childId: idStr("Criança não encontrada.") });

/** Salva a ficha da criança (todos os campos do formulário). */
export async function updateChild(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const idp = parseForm(childIdSchema, fd);
    if (!idp.ok) return { error: idp.error };
    const p = parseForm(childFormSchema, fd);
    if (!p.ok) return { error: p.error };
    const dateProblem = validateChildDates(p.data);
    if (dateProblem) return { error: dateProblem };
    const { ctx, child } = await requireChild(idp.data.childId, "EDITOR");
    if (child.archivedAt) return { error: "Esta criança está arquivada. Restaure antes de editar." };
    await prisma.child.update({
      where: { id: child.id },
      data: { ...childPlainColumns(p.data), ...encryptedColumns(p.data) },
    });
    await audit(ctx, "UPDATE", "Child", child.id, "Ficha da criança atualizada");
    revalidateChild();
  } catch (e) {
    return actionError(e);
  }
  redirect("/crianca?salvo=1");
}

/** Cadastra outra criança na família e já deixa ela selecionada. */
export async function createChild(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(childFormSchema, fd);
    if (!p.ok) return { error: p.error };
    const dateProblem = validateChildDates(p.data);
    if (dateProblem) return { error: dateProblem };
    const ctx = await requireFamily("EDITOR");
    const count = await prisma.child.count({ where: { familyId: ctx.family.id, archivedAt: null } });
    if (count >= MAX_CHILDREN) return { error: `Uma família pode ter até ${MAX_CHILDREN} crianças cadastradas.` };
    const child = await prisma.child.create({
      data: { familyId: ctx.family.id, ...childPlainColumns(p.data), ...encryptedColumns(p.data) },
      select: { id: true },
    });
    await setActiveChild(child.id);
    await audit(ctx, "CREATE", "Child", child.id, "Criança cadastrada na família");
    revalidateChild();
  } catch (e) {
    return actionError(e);
  }
  redirect("/crianca?nova=1");
}

/**
 * Arquiva a criança: some do app, mas os registros ficam guardados e dá
 * para restaurar. Se era a criança selecionada, limpa a seleção.
 */
export async function archiveChild(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let target: string;
  try {
    const p = parseForm(childIdSchema, fd);
    if (!p.ok) return { error: p.error };
    const { ctx, child } = await requireChild(p.data.childId, "OWNER");
    if (!child.archivedAt) {
      await prisma.child.update({ where: { id: child.id }, data: { archivedAt: new Date() } });
      await audit(ctx, "ARCHIVE", "Child", child.id, "Criança arquivada");
    }
    const store = await cookies();
    if (store.get(ACTIVE_CHILD_COOKIE)?.value === child.id) store.delete(ACTIVE_CHILD_COOKIE);
    const remaining = await prisma.child.count({ where: { familyId: ctx.family.id, archivedAt: null } });
    revalidateChild();
    target = remaining > 0 ? "/crianca?arquivada=1" : "/crianca/nova?arquivada=1";
  } catch (e) {
    return actionError(e);
  }
  redirect(target);
}

/**
 * Confere o nome digitado para excluir: sem diferenciar maiúsculas, acentos
 * e espaços extras (teclado do celular), mas o nome inteiro.
 */
function isChildNameConfirmation(typed: unknown, name: string): boolean {
  if (typeof typed !== "string") return false;
  const norm = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLocaleLowerCase("pt-BR");
  const t = norm(typed);
  return t.length > 0 && t === norm(name);
}

/**
 * Exclui DEFINITIVAMENTE a criança e tudo o que foi registrado sobre ela
 * (LGPD art. 18, VI): ficha, diário, marcos, alimentos, remédios e doses,
 * documentos, perguntas, rotinas, direitos, compromissos dela na agenda,
 * links de relatório e os contatos da equipe ligados só a ela. Só a
 * responsável principal (OWNER), digitando o nome da criança para confirmar.
 */
export async function deleteChild(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let target: string;
  try {
    const p = parseForm(childIdSchema, fd);
    if (!p.ok) return { error: p.error };
    const { ctx, child } = await requireChild(p.data.childId, "OWNER");
    if (!isChildNameConfirmation(fd.get("confirmName"), child.name)) {
      return { error: "O nome digitado não confere. Digite o nome da criança como aparece acima para confirmar." };
    }
    await prisma.$transaction(async (tx) => {
      // Contato.childId não tem cascata no banco: apaga os ligados só a esta criança.
      await tx.contact.deleteMany({ where: { familyId: ctx.family.id, childId: child.id } });
      // O resto vai pela cascata do schema (onDelete: Cascade em tudo que é da criança).
      await tx.child.deleteMany({ where: { id: child.id, familyId: ctx.family.id } });
    });
    await audit(ctx, "DELETE", "Child", child.id, "Criança e todos os registros dela excluídos");
    const store = await cookies();
    if (store.get(ACTIVE_CHILD_COOKIE)?.value === child.id) store.delete(ACTIVE_CHILD_COOKIE);
    const remaining = await prisma.child.count({ where: { familyId: ctx.family.id, archivedAt: null } });
    revalidateChild();
    target = remaining > 0 ? "/crianca?excluida=1" : "/crianca/nova?excluida=1";
  } catch (e) {
    return actionError(e);
  }
  redirect(target);
}

/** Traz de volta uma criança arquivada e seleciona ela. */
export async function restoreChild(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(childIdSchema, fd);
    if (!p.ok) return { error: p.error };
    const { ctx, child } = await requireChild(p.data.childId, "OWNER");
    if (child.archivedAt) {
      const count = await prisma.child.count({ where: { familyId: ctx.family.id, archivedAt: null } });
      if (count >= MAX_CHILDREN) return { error: `Uma família pode ter até ${MAX_CHILDREN} crianças cadastradas.` };
      await prisma.child.update({ where: { id: child.id }, data: { archivedAt: null } });
      await audit(ctx, "RESTORE", "Child", child.id, "Criança restaurada");
    }
    await setActiveChild(child.id);
    revalidateChild();
  } catch (e) {
    return actionError(e);
  }
  redirect("/crianca?restaurada=1");
}
