"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { AccessError, actionError, requireChild, requireFamily, type ActionState } from "@/lib/access";
import { encryptOpt } from "@/lib/crypto";
import { audit } from "@/lib/audit";
import { parseForm } from "@/lib/forms";
import { labelOf, FOOD_ITEM_STATUS } from "@/lib/constants";
import { auditSummary, manualMilestoneDate, nextFoodStatusOnTry, normalizeFoodName, validateOccurredAt } from "@/lib/diary";
import {
  FOOD_ADD_SCHEMA,
  FOOD_STATUS_SCHEMA,
  ID_SCHEMA,
  MILESTONE_SCHEMA,
  QUICK_MOOD_SCHEMA,
  parseLogForm,
  type LogInput,
} from "@/lib/diary-forms";
import { findLinkedMilestone } from "@/lib/diary-data";

/*
 * Diário: registros (LogEntry), seletividade alimentar (FoodItem) e marcos
 * (Milestone). Toda mutação exige papel EDITOR na família da criança, e todo
 * registro é buscado junto com a família (nunca só pelo id).
 */

function revalidateDiary() {
  revalidatePath("/diario", "layout");
  revalidatePath("/padroes");
  revalidatePath("/");
}

/** Erro inesperado em action sem estado: registra (sem dados) e volta com aviso. */
function failTarget(e: unknown, base: string): string {
  if (e instanceof AccessError) return `${base}?erro=permissao`;
  actionError(e); // re-lança redirect do Next; registra o resto
  return `${base}?erro=1`;
}

type Tx = Prisma.TransactionClient;

/** Colunas do LogEntry a partir dos dados validados (textos cifrados aqui). */
function logColumns(input: LogInput) {
  return {
    type: input.type,
    occurredAt: input.occurredAt,
    mood: input.mood,
    intensity: input.intensity,
    durationMin: input.durationMin,
    triggers: input.triggers,
    helped: input.helped,
    location: input.location,
    antecedent: encryptOpt(input.antecedent),
    behavior: encryptOpt(input.behavior),
    consequence: encryptOpt(input.consequence),
    sleepStart: input.sleepStart,
    sleepEnd: input.sleepEnd,
    wakings: input.wakings,
    sleepQuality: input.sleepQuality,
    foodStatus: input.foodStatus,
    foods: input.foods,
    healthTags: input.healthTags,
    note: encryptOpt(input.note),
  };
}

/** Alimento experimentado: cria como "Experimentando" ou soma uma tentativa. */
async function registerFoodTry(tx: Tx, childId: string, rawName: string) {
  const name = normalizeFoodName(rawName);
  if (!name) return;
  const existing = await tx.foodItem.findFirst({ where: { childId, name: { equals: name, mode: "insensitive" } } });
  if (existing) {
    await tx.foodItem.update({
      where: { id: existing.id },
      data: { tries: { increment: 1 }, status: nextFoodStatusOnTry(existing.status) },
    });
  } else {
    await tx.foodItem.create({ data: { childId, name, status: "EM_TESTE", tries: 1 } });
  }
}

// ───────────────────────── Registros ─────────────────────────

/** Humor em 1 toque: grava "agora" e volta para o diário com realce. */
export async function quickMood(formData: FormData): Promise<void> {
  let target = "/diario?erro=1";
  try {
    const p = parseForm(QUICK_MOOD_SCHEMA, formData);
    if (p.ok) {
      const back = p.data.voltar ?? "/diario";
      const { ctx, child } = await requireChild(p.data.childId, "EDITOR");
      const row = await prisma.logEntry.create({
        data: { childId: child.id, authorId: ctx.user.id, type: "HUMOR", occurredAt: new Date(), mood: p.data.mood },
      });
      await audit(ctx, "CREATE", "LogEntry", row.id, auditSummary("HUMOR"));
      revalidateDiary();
      target = `${back}?salvo=${row.id}`;
    }
  } catch (e) {
    target = failTarget(e, "/diario");
  }
  redirect(target);
}

/** Cria ou edita um registro de qualquer tipo (campo oculto `type`; `id` na edição). */
export async function saveLog(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let target: string;
  try {
    const p = parseLogForm(formData);
    if (!p.ok) return { error: p.error };
    const { ctx, child } = await requireChild(p.childId, "EDITOR");
    const input = p.input;
    const columns = logColumns(input);

    if (p.id) {
      const existing = await prisma.logEntry.findFirst({
        where: { id: p.id, childId: child.id, child: { familyId: ctx.family.id } },
      });
      if (!existing) return { error: "Registro não encontrado. Ele pode ter sido excluído." };
      if (existing.type !== input.type) return { error: "Não é possível mudar o tipo de um registro." };
      await prisma.$transaction(async (tx) => {
        await tx.logEntry.update({ where: { id: existing.id }, data: columns });
        if (input.type === "CONQUISTA") {
          const linked = await findLinkedMilestone(child.id, existing.id, tx);
          if (input.milestone) {
            const data = {
              title: input.milestone.title,
              area: input.milestone.area,
              achievedAt: input.occurredAt,
              note: encryptOpt(input.note),
            };
            if (linked) await tx.milestone.update({ where: { id: linked.id }, data });
            else await tx.milestone.create({ data: { ...data, childId: child.id, logId: existing.id } });
          } else if (linked) {
            await tx.milestone.delete({ where: { id: linked.id } });
          }
        }
      });
      await audit(ctx, "UPDATE", "LogEntry", existing.id, auditSummary(input.type));
      target = `/diario/${existing.id}?atualizado=1`;
    } else {
      const row = await prisma.$transaction(async (tx) => {
        const created = await tx.logEntry.create({ data: { ...columns, childId: child.id, authorId: ctx.user.id } });
        if (input.type === "CONQUISTA" && input.milestone) {
          await tx.milestone.create({
            data: {
              childId: child.id,
              logId: created.id,
              title: input.milestone.title,
              area: input.milestone.area,
              achievedAt: input.occurredAt,
              note: encryptOpt(input.note),
            },
          });
        }
        if (input.type === "ALIMENTACAO") {
          for (const food of input.newFoods) await registerFoodTry(tx, child.id, food);
        }
        return created;
      });
      await audit(ctx, "CREATE", "LogEntry", row.id, auditSummary(input.type));
      if (input.milestone) await audit(ctx, "CREATE", "Milestone", null, "Marco do desenvolvimento");
      target = `/diario?salvo=${row.id}`;
    }
    revalidateDiary();
  } catch (e) {
    return actionError(e);
  }
  redirect(target);
}

/** Exclui um registro (e o marco criado a partir dele, se houver). */
export async function deleteLog(formData: FormData): Promise<void> {
  let target = "/diario?excluido=1";
  try {
    const p = parseForm(ID_SCHEMA, formData);
    if (!p.ok) {
      target = "/diario?erro=1";
    } else {
      const ctx = await requireFamily("EDITOR");
      const log = await prisma.logEntry.findFirst({ where: { id: p.data.id, child: { familyId: ctx.family.id } } });
      if (!log) {
        target = "/diario?erro=1";
      } else {
        await prisma.$transaction(async (tx) => {
          if (log.type === "CONQUISTA") {
            const linked = await findLinkedMilestone(log.childId, log.id, tx);
            if (linked) await tx.milestone.delete({ where: { id: linked.id } });
          }
          await tx.logEntry.delete({ where: { id: log.id } });
        });
        await audit(ctx, "DELETE", "LogEntry", log.id, auditSummary(log.type));
        revalidateDiary();
      }
    }
  } catch (e) {
    target = failTarget(e, "/diario");
  }
  redirect(target);
}

// ───────────────────────── Seletividade alimentar ─────────────────────────

const FOODS_PATH = "/diario/alimentos";

/** Adiciona um alimento à lista (ou atualiza a situação se ele já estiver lá). */
export async function addFood(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const p = parseForm(FOOD_ADD_SCHEMA, formData);
    if (!p.ok) return { error: p.error };
    const { ctx, child } = await requireChild(p.data.childId, "EDITOR");
    const name = normalizeFoodName(p.data.name);
    if (!name) return { error: "Escreva o nome do alimento" };
    const label = labelOf(FOOD_ITEM_STATUS, p.data.status).toLowerCase();
    const existing = await prisma.foodItem.findFirst({
      where: { childId: child.id, name: { equals: name, mode: "insensitive" } },
    });
    if (existing) {
      await prisma.foodItem.update({
        where: { id: existing.id },
        data: { status: p.data.status, ...(p.data.notes ? { notes: p.data.notes } : {}) },
      });
      await audit(ctx, "UPDATE", "FoodItem", existing.id, "Alimento da seletividade alimentar");
      revalidatePath(FOODS_PATH);
      return { ok: `${existing.name} já estava na lista. Agora está em “${label}”.` };
    }
    const row = await prisma.foodItem.create({
      data: { childId: child.id, name, status: p.data.status, notes: p.data.notes ?? null },
    });
    await audit(ctx, "CREATE", "FoodItem", row.id, "Alimento da seletividade alimentar");
    revalidatePath(FOODS_PATH);
    return { ok: `${name} entrou em “${label}”.` };
  } catch (e) {
    return actionError(e);
  }
}

async function findFood(id: string) {
  const ctx = await requireFamily("EDITOR");
  const food = await prisma.foodItem.findFirst({ where: { id, child: { familyId: ctx.family.id } } });
  return { ctx, food };
}

/** Move o alimento para Aceita / Experimentando / Recusa. */
export async function setFoodStatus(formData: FormData): Promise<void> {
  let target = FOODS_PATH;
  try {
    const p = parseForm(FOOD_STATUS_SCHEMA, formData);
    if (!p.ok) throw new Error("Formulário inválido");
    const { ctx, food } = await findFood(p.data.id);
    if (food) {
      await prisma.foodItem.update({ where: { id: food.id }, data: { status: p.data.status } });
      await audit(ctx, "UPDATE", "FoodItem", food.id, "Situação de alimento alterada");
      revalidatePath(FOODS_PATH);
    }
  } catch (e) {
    target = failTarget(e, FOODS_PATH);
  }
  redirect(target);
}

/** "Tentou de novo": soma uma tentativa. */
export async function foodTriedAgain(formData: FormData): Promise<void> {
  let target = FOODS_PATH;
  try {
    const p = parseForm(ID_SCHEMA, formData);
    if (!p.ok) throw new Error("Formulário inválido");
    const { ctx, food } = await findFood(p.data.id);
    if (food) {
      await prisma.foodItem.update({ where: { id: food.id }, data: { tries: { increment: 1 } } });
      await audit(ctx, "UPDATE", "FoodItem", food.id, "Nova tentativa de alimento");
      revalidatePath(FOODS_PATH);
    }
  } catch (e) {
    target = failTarget(e, FOODS_PATH);
  }
  redirect(target);
}

/** Tira o alimento da lista. */
export async function deleteFood(formData: FormData): Promise<void> {
  let target = FOODS_PATH;
  try {
    const p = parseForm(ID_SCHEMA, formData);
    if (!p.ok) throw new Error("Formulário inválido");
    const { ctx, food } = await findFood(p.data.id);
    if (food) {
      await prisma.foodItem.delete({ where: { id: food.id } });
      await audit(ctx, "DELETE", "FoodItem", food.id, "Alimento removido da lista");
      revalidatePath(FOODS_PATH);
    }
  } catch (e) {
    target = failTarget(e, FOODS_PATH);
  }
  redirect(target);
}

// ───────────────────────── Marcos do desenvolvimento ─────────────────────────

const CONQUESTS_PATH = "/diario/conquistas";

export async function addMilestone(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const p = parseForm(MILESTONE_SCHEMA, formData);
    if (!p.ok) return { error: p.error };
    const achievedAt = manualMilestoneDate(p.data.date);
    const problem = validateOccurredAt(achievedAt);
    if (problem) return { error: problem };
    const { ctx, child } = await requireChild(p.data.childId, "EDITOR");
    const row = await prisma.milestone.create({
      data: {
        childId: child.id,
        title: p.data.title,
        area: p.data.area,
        achievedAt,
        note: encryptOpt(p.data.note),
      },
    });
    await audit(ctx, "CREATE", "Milestone", row.id, "Marco do desenvolvimento");
    revalidatePath(CONQUESTS_PATH);
    revalidatePath("/padroes");
    revalidatePath("/");
    return { ok: "Marco registrado! Que conquista bonita. 🎉" };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteMilestone(formData: FormData): Promise<void> {
  let target = CONQUESTS_PATH;
  try {
    const p = parseForm(ID_SCHEMA, formData);
    if (!p.ok) throw new Error("Formulário inválido");
    const ctx = await requireFamily("EDITOR");
    const m = await prisma.milestone.findFirst({ where: { id: p.data.id, child: { familyId: ctx.family.id } } });
    if (m) {
      await prisma.milestone.delete({ where: { id: m.id } });
      await audit(ctx, "DELETE", "Milestone", m.id, "Marco do desenvolvimento");
      revalidatePath(CONQUESTS_PATH);
      revalidatePath("/");
    }
  } catch (e) {
    target = failTarget(e, CONQUESTS_PATH);
  }
  redirect(target);
}
