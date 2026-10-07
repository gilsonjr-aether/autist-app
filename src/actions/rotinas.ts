"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { AccessError, actionError, requireChild, requireFamily, type ActionState, type FamilyContext } from "@/lib/access";
import { audit } from "@/lib/audit";
import { formObject } from "@/lib/forms";
import { findTemplate } from "@/lib/routine-templates";
import {
  clampRun,
  duplicateTitle,
  idString,
  isDuplicateRun,
  kindOption,
  parseRoutineForm,
  runInputSchema,
  toStepRows,
} from "@/lib/routines";

/*
 * Rotinas visuais (Routine, RoutineStep, RoutineRun). Toda mutação exige
 * papel EDITOR, e toda rotina é buscada junto com a família ativa
 * (where { id, child: { familyId } }), nunca só pelo id.
 * Auditoria só com o tipo da rotina — nunca o título nem os passos.
 */

const LIST_PATH = "/rotinas";

function revalidateRoutines(routineId?: string) {
  revalidatePath(LIST_PATH, "layout");
  revalidatePath("/");
  if (routineId) revalidatePath(`/rotina/${routineId}`);
}

/** Erro inesperado em action sem estado: registra (sem dados) e volta com aviso. */
function failTarget(e: unknown, base: string): string {
  if (e instanceof AccessError) return `${base}?erro=permissao`;
  actionError(e); // re-lança redirect do Next; registra o resto
  return `${base}?erro=1`;
}

/** Busca uma rotina da família ativa (com os passos em ordem). */
async function findFamilyRoutine(ctx: FamilyContext, id: string) {
  return prisma.routine.findFirst({
    where: { id, child: { familyId: ctx.family.id } },
    include: { steps: { orderBy: { position: "asc" } } },
  });
}

function kindAudit(kind: string): string {
  return kindOption(kind).label;
}

// ───────────────────────── Criar / editar ─────────────────────────

/** Cria (com `childId`) ou edita (com `id`) uma rotina e todos os passos. */
export async function saveRoutine(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let target: string;
  try {
    const p = parseRoutineForm(formObject(fd));
    if (!p.ok) return { error: p.error };
    const d = p.data;
    const fields = { title: d.title, kind: d.kind, period: d.period, emoji: d.emoji };

    if (d.id) {
      const ctx = await requireFamily("EDITOR");
      const existing = await prisma.routine.findFirst({
        where: { id: d.id, child: { familyId: ctx.family.id } },
        select: { id: true },
      });
      if (!existing) return { error: "Rotina não encontrada. Ela pode ter sido excluída por alguém da família." };
      // Troca todos os passos de uma vez (mesma operação = atômico).
      await prisma.routine.update({
        where: { id: existing.id },
        data: { ...fields, steps: { deleteMany: {}, create: toStepRows(d.steps) } },
      });
      await audit(ctx, "UPDATE", "Routine", existing.id, `Rotina visual editada (${kindAudit(d.kind)})`);
      revalidateRoutines(existing.id);
      target = `${LIST_PATH}?salvo=${existing.id}`;
    } else {
      if (!d.childId) return { error: "Escolha a criança antes de salvar." };
      const { ctx, child } = await requireChild(d.childId, "EDITOR");
      const row = await prisma.routine.create({
        data: { ...fields, childId: child.id, steps: { create: toStepRows(d.steps) } },
        select: { id: true },
      });
      await audit(ctx, "CREATE", "Routine", row.id, `Rotina visual criada (${kindAudit(d.kind)})`);
      revalidateRoutines();
      target = `${LIST_PATH}?salvo=${row.id}`;
    }
  } catch (e) {
    return actionError(e);
  }
  redirect(target);
}

const templateSchema = z.object({
  template: z.string().max(40),
  childId: idString("Escolha a criança."),
});

/** "Usar este modelo": copia o modelo para a criança e abre para editar. */
export async function createFromTemplate(fd: FormData): Promise<void> {
  let target = `${LIST_PATH}?erro=1`;
  try {
    const p = templateSchema.safeParse(formObject(fd));
    const template = p.success ? findTemplate(p.data.template) : undefined;
    if (p.success && template) {
      const { ctx, child } = await requireChild(p.data.childId, "EDITOR");
      const row = await prisma.routine.create({
        data: {
          childId: child.id,
          title: template.title,
          kind: template.kind,
          period: template.period,
          emoji: template.emoji,
          steps: { create: toStepRows(template.steps) },
        },
        select: { id: true },
      });
      await audit(ctx, "CREATE", "Routine", row.id, `Rotina visual criada a partir de modelo (${kindAudit(template.kind)})`);
      revalidateRoutines();
      target = `${LIST_PATH}/${row.id}?modelo=1`;
    }
  } catch (e) {
    target = failTarget(e, LIST_PATH);
  }
  redirect(target);
}

const idSchema = z.object({ id: idString() });

/** Duplica a rotina (com os passos) para a mesma criança e abre a cópia. */
export async function duplicateRoutine(fd: FormData): Promise<void> {
  let target = `${LIST_PATH}?erro=1`;
  try {
    const p = idSchema.safeParse(formObject(fd));
    if (p.success) {
      const ctx = await requireFamily("EDITOR");
      const original = await findFamilyRoutine(ctx, p.data.id);
      if (original) {
        const row = await prisma.routine.create({
          data: {
            childId: original.childId,
            title: duplicateTitle(original.title),
            kind: original.kind,
            period: original.period,
            emoji: original.emoji,
            steps: {
              create: original.steps.map((s, position) => ({ position, emoji: s.emoji, text: s.text, minutes: s.minutes })),
            },
          },
          select: { id: true },
        });
        await audit(ctx, "CREATE", "Routine", row.id, `Rotina visual duplicada (${kindAudit(original.kind)})`);
        revalidateRoutines();
        target = `${LIST_PATH}/${row.id}?copia=1`;
      }
    }
  } catch (e) {
    target = failTarget(e, LIST_PATH);
  }
  redirect(target);
}

/** Exclui a rotina, os passos e o histórico de conclusões. */
export async function deleteRoutine(fd: FormData): Promise<void> {
  let target = `${LIST_PATH}?erro=1`;
  try {
    const p = idSchema.safeParse(formObject(fd));
    if (p.success) {
      const ctx = await requireFamily("EDITOR");
      const routine = await prisma.routine.findFirst({
        where: { id: p.data.id, child: { familyId: ctx.family.id } },
        select: { id: true, kind: true },
      });
      if (routine) {
        await prisma.routine.delete({ where: { id: routine.id } });
        await audit(ctx, "DELETE", "Routine", routine.id, `Rotina visual excluída (${kindAudit(routine.kind)})`);
        revalidateRoutines(routine.id);
        target = `${LIST_PATH}?excluida=1`;
      }
    }
  } catch (e) {
    target = failTarget(e, LIST_PATH);
  }
  redirect(target);
}

// ───────────────────────── Modo criança ─────────────────────────

export type RunResult = { saved: boolean; error?: string };

/**
 * Grava uma conclusão no modo criança (chamada direta do cliente, sem
 * formulário). Só quem pode editar grava; quem só visualiza usa sem gravar.
 * Nunca redireciona: a criança continua na tela de comemoração.
 */
export async function recordRoutineRun(input: { routineId: string; stepsDone: number }): Promise<RunResult> {
  try {
    const p = runInputSchema.safeParse(input);
    if (!p.success) return { saved: false, error: "Não deu para guardar esta conclusão." };
    const ctx = await requireFamily();
    if (!ctx.canEdit) return { saved: false };
    const routine = await prisma.routine.findFirst({
      where: { id: p.data.routineId, child: { familyId: ctx.family.id } },
      select: {
        id: true,
        kind: true,
        _count: { select: { steps: true } },
        runs: { orderBy: { completedAt: "desc" }, take: 1, select: { completedAt: true } },
      },
    });
    if (!routine) return { saved: false, error: "Esta rotina não existe mais." };
    const now = new Date();
    // Toque repetido ou reenvio da rede: a conclusão já está guardada.
    if (isDuplicateRun(routine.runs[0]?.completedAt, now)) return { saved: true };
    const { stepsDone, stepsTotal } = clampRun(p.data.stepsDone, routine._count.steps);
    const run = await prisma.routineRun.create({
      data: { routineId: routine.id, completedAt: now, stepsDone, stepsTotal },
      select: { id: true },
    });
    await audit(
      ctx,
      "CREATE",
      "RoutineRun",
      run.id,
      routine.kind === "HISTORIA" ? "História social lida no modo criança" : "Rotina visual concluída no modo criança"
    );
    revalidatePath(LIST_PATH, "layout");
    revalidatePath("/");
    return { saved: true };
  } catch (e) {
    if (e instanceof AccessError) return { saved: false, error: e.message };
    const digest = e && typeof e === "object" && "digest" in e ? String((e as { digest?: unknown }).digest) : "";
    if (digest.startsWith("NEXT_REDIRECT")) {
      return { saved: false, error: "Sua sessão terminou. Entre de novo para guardar as próximas conclusões." };
    }
    console.error("recordRoutineRun falhou", e);
    return { saved: false, error: "Não deu para guardar agora. Tudo bem, a rotina foi feita do mesmo jeito." };
  }
}
