"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { actionError, requireChild, type ActionState } from "@/lib/access";
import { encryptOpt } from "@/lib/crypto";
import { audit } from "@/lib/audit";
import { parseForm } from "@/lib/forms";
import { isEmptyProgress, progressSavedMessage, rightProgressSchema } from "@/lib/content/progress-form";
import { callName } from "@/lib/crianca-profile";

/*
 * Direitos: acompanhamento dos pedidos de cada criança (RightProgress).
 * Exige papel EDITOR na família da criança; anotações são cifradas; a
 * auditoria não registra qual direito nem o conteúdo (pode revelar renda
 * ou saúde da família).
 */

/** Cria, atualiza ou limpa o acompanhamento de um direito para a criança. */
export async function saveRightProgress(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const p = parseForm(rightProgressSchema, formData);
    if (!p.ok) return { error: p.error };
    const { ctx, child } = await requireChild(p.data.childId, "EDITOR");
    if (child.archivedAt) return { error: "Esta criança está arquivada. Restaure o cadastro para voltar a registrar." };
    const { rightKey, status } = p.data;
    const name = callName(child);

    if (isEmptyProgress(p.data)) {
      const removed = await prisma.rightProgress.deleteMany({ where: { childId: child.id, rightKey } });
      if (removed.count > 0) await audit(ctx, "DELETE", "RightProgress", null, "Acompanhamento de direito reiniciado");
      revalidatePath("/direitos", "layout");
      return { ok: progressSavedMessage(status, name, true) };
    }

    const data = { status, protocol: p.data.protocol ?? null, notes: encryptOpt(p.data.notes) };
    const row = await prisma.rightProgress.upsert({
      where: { childId_rightKey: { childId: child.id, rightKey } },
      create: { childId: child.id, rightKey, ...data },
      update: data,
    });
    await audit(ctx, "UPDATE", "RightProgress", row.id, "Acompanhamento de direito atualizado");
    revalidatePath("/direitos", "layout");
    return { ok: progressSavedMessage(status, name, false) };
  } catch (e) {
    return actionError(e);
  }
}
