"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { actionError, requireFamily, type ActionState } from "@/lib/access";
import { encryptOpt } from "@/lib/crypto";
import { audit } from "@/lib/audit";
import { optText, parseForm } from "@/lib/forms";
import { parseLocalDate, todayKey } from "@/lib/dates";

/*
 * Cuidar de mim: check-in de bem-estar de quem cuida.
 * Os dados são PESSOAIS (SelfCareCheckin.userId): toda consulta filtra por
 * ctx.user.id e a auditoria é gravada sem família, para nunca aparecer na
 * "Atividade recente" dos outros membros.
 */

const CUIDAR_PATH = "/cuidar";

const scale = (msg: string) =>
  z.coerce
    .number({ required_error: msg, invalid_type_error: msg })
    .int(msg)
    .min(1, msg)
    .max(5, msg);

const checkinSchema = z.object({
  energy: scale("Escolha como está sua energia"),
  stress: scale("Escolha quanto estresse você está sentindo"),
  sleep: scale("Escolha como você dormiu"),
  support: scale("Opção inválida").optional(),
  note: optText(1000),
});

/**
 * Salva o check-in de hoje. Se já existe um hoje (fuso de Brasília), ele é
 * atualizado: "refazer" não cria um segundo registro no mesmo dia.
 */
export async function saveCheckin(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(checkinSchema, fd);
    if (!p.ok) return { error: p.error };
    const ctx = await requireFamily();
    const userId = ctx.user.id;
    const data = {
      energy: p.data.energy,
      stress: p.data.stress,
      sleep: p.data.sleep,
      support: p.data.support ?? null,
      note: encryptOpt(p.data.note),
    };
    const startOfToday = parseLocalDate(todayKey());
    const existing = await prisma.selfCareCheckin.findFirst({
      where: { userId, createdAt: { gte: startOfToday } },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    if (existing) {
      await prisma.selfCareCheckin.update({ where: { id: existing.id }, data });
      await audit({ user: ctx.user }, "UPDATE", "SelfCareCheckin", existing.id, "Check-in pessoal refeito");
    } else {
      const row = await prisma.selfCareCheckin.create({ data: { ...data, userId }, select: { id: true } });
      await audit({ user: ctx.user }, "CREATE", "SelfCareCheckin", row.id, "Check-in pessoal");
    }
    revalidatePath(CUIDAR_PATH);
  } catch (e) {
    return actionError(e);
  }
  redirect(`${CUIDAR_PATH}?salvo=1`);
}

/** Apaga TODOS os check-ins da própria pessoa (direito de exclusão, LGPD). */
export async function deleteMyCheckins(_prev: ActionState, _fd: FormData): Promise<ActionState> {
  try {
    const ctx = await requireFamily();
    const r = await prisma.selfCareCheckin.deleteMany({ where: { userId: ctx.user.id } });
    await audit({ user: ctx.user }, "DELETE", "SelfCareCheckin", null, `Check-ins pessoais apagados (${r.count})`);
    revalidatePath(CUIDAR_PATH);
  } catch (e) {
    return actionError(e);
  }
  redirect(`${CUIDAR_PATH}?apagado=1`);
}
