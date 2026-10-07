"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { actionError, requireChild, requireFamily, type ActionState } from "@/lib/access";
import { encrypt, encryptOpt } from "@/lib/crypto";
import { audit } from "@/lib/audit";
import { parseForm } from "@/lib/forms";
import { CONTACT_KINDS, DOC_KINDS, DOSE_STATUS, labelOf } from "@/lib/constants";
import { addDays, parseLocalDate, parseLocalDateTime, toLocalDateInput, toLocalTimeInput, todayKey } from "@/lib/dates";
import {
  DOSE_BACKFILL_DAYS,
  endDateOnEditStopped,
  endDateOnStop,
  isOngoing,
  isRealSlot,
  normalizeTime,
  previousDayKey,
  resumePlan,
  sameTimes,
  scheduleChangeDay,
} from "@/lib/medications";
import { safeContactReturn } from "@/components/saude/contact-return";
import {
  answerSchema,
  childItemSchema,
  contactSchema,
  documentSchema,
  doseSchema,
  idStr,
  medicationSchema,
  questionSchema,
  undoDoseSchema,
} from "@/lib/saude-forms";

/*
 * Saúde: medicações e doses, documentos, equipe e perguntas para a consulta.
 * - Medication/ChildDocument/Question: a criança vem do formulário e é
 *   conferida com requireChild(childId, "EDITOR"); o registro é buscado
 *   SEMPRE com { id, childId: child.id }.
 * - Contact: pertence à família; buscado com { id, familyId }.
 * - Textos "(cifrado)" passam por encrypt/encryptOpt.
 * - Auditoria sem conteúdo sensível (nada de nome de remédio ou texto).
 */

function revalidateHealth() {
  revalidatePath("/saude", "layout");
  revalidatePath("/");
}

const optDate = (v: string | undefined) => (v ? parseLocalDate(v) : null);

/* ───────────────────────── Medicações ───────────────────────── */

/**
 * Dia a partir do qual os horários novos valem num registro novo, ou null
 * para editar o mesmo registro (ver scheduleChangeDay). Só consulta as
 * doses quando os horários de um remédio em uso mudaram. O remédio já foi
 * conferido com a criança.
 */
async function timesChangeDay(
  existing: { id: string; times: string[]; active: boolean; endDate: Date | null },
  newTimes: string[],
  newEndDate: Date | null,
  today: string
): Promise<string | null> {
  if (sameTimes(existing.times, newTimes) || !isOngoing(existing, today)) return null;
  const todayStart = parseLocalDate(today);
  const [before, todays] = await Promise.all([
    prisma.medicationDose.findFirst({
      where: { medicationId: existing.id, scheduledAt: { lt: todayStart } },
      select: { id: true },
    }),
    prisma.medicationDose.findMany({
      where: { medicationId: existing.id, scheduledAt: { gte: todayStart, lt: addDays(todayStart, 1) } },
      select: { scheduledAt: true },
    }),
  ]);
  return scheduleChangeDay({
    med: existing,
    newTimes,
    newEndDate,
    todayKey: today,
    markedBeforeToday: Boolean(before),
    markedTimesToday: todays.map((d) => toLocalTimeInput(d.scheduledAt)),
  });
}

export async function saveMedication(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let target: string;
  try {
    const p = parseForm(medicationSchema, fd);
    if (!p.ok) return { error: p.error };
    const d = p.data;
    const { ctx, child } = await requireChild(d.childId, "EDITOR");
    const data = {
      name: d.name,
      dosage: d.dosage,
      times: d.times,
      prescriber: d.prescriber ?? null,
      startDate: optDate(d.startDate),
      endDate: optDate(d.endDate),
      notes: encryptOpt(d.notes),
    };
    if (d.id) {
      const existing = await prisma.medication.findFirst({ where: { id: d.id, childId: child.id } });
      if (!existing) return { error: "Remédio não encontrado. Ele pode ter sido excluído." };
      const today = todayKey();
      // Encerrado continua encerrado: "Termina em" vazio mantém o fim gravado
      // (não estende o tratamento) e o fim nunca fica depois de hoje.
      if (!existing.active) data.endDate = endDateOnEditStopped(data.endDate, existing.endDate, today);
      const changeDay = await timesChangeDay(existing, data.times, data.endDate, today);
      if (changeDay) {
        // Horários mudaram num remédio em uso com doses marcadas: o registro
        // atual fica encerrado na véspera, com os horários antigos (o
        // histórico, a adesão e o relatório dos dias passados não mudam), e
        // os horários novos valem num registro novo a partir de changeDay.
        const dayStart = parseLocalDate(changeDay);
        const startDate = data.startDate && toLocalDateInput(data.startDate) > changeDay ? data.startDate : dayStart;
        const newId = await prisma.$transaction(async (tx) => {
          await tx.medication.update({
            where: { id: existing.id },
            data: { active: false, endDate: parseLocalDate(previousDayKey(changeDay)) },
          });
          const row = await tx.medication.create({
            data: { ...data, startDate, active: true, childId: child.id },
            select: { id: true },
          });
          // Marcações a partir do dia da troca passam para o registro novo.
          await tx.medicationDose.updateMany({
            where: { medicationId: existing.id, scheduledAt: { gte: dayStart } },
            data: { medicationId: row.id },
          });
          return row.id;
        });
        await audit(ctx, "UPDATE", "Medication", existing.id, "Medicação encerrada por troca de horários");
        await audit(ctx, "CREATE", "Medication", newId, "Medicação com horários novos");
        target = `/saude/medicacoes/${newId}?salvo=1&horarios=1`;
      } else {
        await prisma.medication.update({ where: { id: existing.id }, data });
        await audit(ctx, "UPDATE", "Medication", existing.id, "Medicação editada");
        target = `/saude/medicacoes/${existing.id}?salvo=1`;
      }
    } else {
      const row = await prisma.medication.create({ data: { ...data, childId: child.id }, select: { id: true } });
      await audit(ctx, "CREATE", "Medication", row.id, "Medicação cadastrada");
      target = `/saude/medicacoes/${row.id}?salvo=1`;
    }
    revalidateHealth();
  } catch (e) {
    return actionError(e);
  }
  redirect(target);
}

const activeSchema = childItemSchema.extend({
  active: z.enum(["0", "1"], { errorMap: () => ({ message: "Ação inválida." }) }),
});

/**
 * Encerra (vale até hoje) ou reativa. Reativar nunca apaga o início real:
 * se o remédio parou antes de hoje, o registro antigo fica encerrado como
 * está e um registro novo começa (ver resumePlan).
 */
export async function setMedicationActive(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let target: string;
  try {
    const p = parseForm(activeSchema, fd);
    if (!p.ok) return { error: p.error };
    const { ctx, child } = await requireChild(p.data.childId, "EDITOR");
    const med = await prisma.medication.findFirst({ where: { id: p.data.id, childId: child.id } });
    if (!med) return { error: "Remédio não encontrado. Ele pode ter sido excluído." };
    const today = todayKey();
    if (p.data.active === "0") {
      await prisma.medication.update({
        where: { id: med.id },
        data: { active: false, endDate: endDateOnStop(med.endDate, today) },
      });
      await audit(ctx, "UPDATE", "Medication", med.id, "Medicação encerrada");
      target = `/saude/medicacoes/${med.id}?encerrada=1`;
    } else {
      const plan = resumePlan(med, today);
      if (plan.mode === "same") {
        await prisma.medication.update({
          where: { id: med.id },
          data: { active: true, endDate: null, startDate: plan.startDate },
        });
        await audit(ctx, "UPDATE", "Medication", med.id, "Medicação reativada");
        target = `/saude/medicacoes/${med.id}?reativada=1`;
      } else {
        // As observações já estão cifradas: são copiadas como estão.
        const row = await prisma.medication.create({
          data: {
            childId: child.id,
            name: med.name,
            dosage: med.dosage,
            times: med.times,
            prescriber: med.prescriber,
            notes: med.notes,
            startDate: plan.startDate,
            endDate: null,
            active: true,
          },
          select: { id: true },
        });
        await audit(ctx, "CREATE", "Medication", row.id, "Medicação reativada (novo período)");
        target = `/saude/medicacoes/${row.id}?reativada=1`;
      }
    }
    revalidateHealth();
  } catch (e) {
    return actionError(e);
  }
  redirect(target);
}

/** Exclui o remédio e todo o histórico de doses dele. */
export async function deleteMedication(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(childItemSchema, fd);
    if (!p.ok) return { error: p.error };
    const { ctx, child } = await requireChild(p.data.childId, "EDITOR");
    const med = await prisma.medication.findFirst({ where: { id: p.data.id, childId: child.id }, select: { id: true } });
    if (!med) return { error: "Remédio não encontrado. Ele pode já ter sido excluído." };
    await prisma.medication.delete({ where: { id: med.id } });
    await audit(ctx, "DELETE", "Medication", med.id, "Medicação excluída");
    revalidateHealth();
  } catch (e) {
    return actionError(e);
  }
  redirect("/saude/medicacoes?excluida=1");
}

/* ───────────────────────── Doses ───────────────────────── */

/** Confere remédio, dia e horário de uma dose vinda do formulário. */
async function findDoseSlot(input: { childId: string; medicationId: string; day: string; time: string }) {
  const { ctx, child } = await requireChild(input.childId, "EDITOR");
  const med = await prisma.medication.findFirst({ where: { id: input.medicationId, childId: child.id } });
  if (!med) return { error: "Remédio não encontrado. Ele pode ter sido excluído." } as const;
  const time = normalizeTime(input.time);
  const today = todayKey();
  const oldest = toLocalDateInput(addDays(parseLocalDate(today), -DOSE_BACKFILL_DAYS));
  if (input.day > today) return { error: "Ainda não dá para marcar doses de dias que não chegaram." } as const;
  if (input.day < oldest) return { error: `Só dá para marcar doses dos últimos ${DOSE_BACKFILL_DAYS} dias.` } as const;
  if (!time || !isRealSlot(med, input.day, time)) {
    return { error: "Esse horário não faz parte deste remédio nesse dia. Atualize a página." } as const;
  }
  return { ctx, med, today, scheduledAt: parseLocalDateTime(input.day, time) } as const;
}

/** ✅ Dada / ⏭️ Não foi dada: um registro por remédio + horário previsto. */
export async function recordDose(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(doseSchema, fd);
    if (!p.ok) return { error: p.error };
    const r = await findDoseSlot(p.data);
    if ("error" in r) return { error: r.error };
    const now = new Date();
    const given = p.data.status === "DADA";
    // Hoje: hora em que marcou. Dia anterior (esquecido): o horário previsto.
    const givenAt = given ? (p.data.day === r.today ? now : r.scheduledAt) : null;
    await prisma.medicationDose.upsert({
      where: { medicationId_scheduledAt: { medicationId: r.med.id, scheduledAt: r.scheduledAt } },
      create: { medicationId: r.med.id, scheduledAt: r.scheduledAt, status: p.data.status, givenAt, authorId: r.ctx.user.id },
      update: { status: p.data.status, givenAt, authorId: r.ctx.user.id },
    });
    const label = labelOf(DOSE_STATUS, p.data.status);
    await audit(r.ctx, "UPDATE", "MedicationDose", r.med.id, `Dose marcada: ${label}`);
    revalidateHealth();
    return { ok: given ? "Anotado: dose dada ✅" : "Anotado: dose não foi dada ⏭️" };
  } catch (e) {
    return actionError(e);
  }
}

/** Desfaz a marcação de um horário. */
export async function undoDose(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(undoDoseSchema, fd);
    if (!p.ok) return { error: p.error };
    const r = await findDoseSlot(p.data);
    if ("error" in r) return { error: r.error };
    await prisma.medicationDose.deleteMany({ where: { medicationId: r.med.id, scheduledAt: r.scheduledAt } });
    await audit(r.ctx, "DELETE", "MedicationDose", r.med.id, "Marcação de dose desfeita");
    revalidateHealth();
    return { ok: "Marcação desfeita." };
  } catch (e) {
    return actionError(e);
  }
}

/* ───────────────────────── Documentos ───────────────────────── */

export async function saveDocument(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(documentSchema, fd);
    if (!p.ok) return { error: p.error };
    const d = p.data;
    const { ctx, child } = await requireChild(d.childId, "EDITOR");
    const data = {
      kind: d.kind,
      title: d.title ?? labelOf(DOC_KINDS, d.kind, "Documento"),
      issuer: d.issuer ?? null,
      issuedAt: optDate(d.issuedAt),
      expiresAt: optDate(d.expiresAt),
      location: d.location ?? null,
      notes: encryptOpt(d.notes),
    };
    if (d.id) {
      const existing = await prisma.childDocument.findFirst({ where: { id: d.id, childId: child.id }, select: { id: true } });
      if (!existing) return { error: "Documento não encontrado. Ele pode ter sido excluído." };
      await prisma.childDocument.update({ where: { id: existing.id }, data });
      await audit(ctx, "UPDATE", "ChildDocument", existing.id, "Documento editado");
    } else {
      const row = await prisma.childDocument.create({ data: { ...data, childId: child.id }, select: { id: true } });
      await audit(ctx, "CREATE", "ChildDocument", row.id, "Documento cadastrado");
    }
    revalidateHealth();
  } catch (e) {
    return actionError(e);
  }
  redirect("/saude/documentos?salvo=1");
}

export async function deleteDocument(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(childItemSchema, fd);
    if (!p.ok) return { error: p.error };
    const { ctx, child } = await requireChild(p.data.childId, "EDITOR");
    const doc = await prisma.childDocument.findFirst({ where: { id: p.data.id, childId: child.id }, select: { id: true } });
    if (!doc) return { error: "Documento não encontrado. Ele pode já ter sido excluído." };
    await prisma.childDocument.delete({ where: { id: doc.id } });
    await audit(ctx, "DELETE", "ChildDocument", doc.id, "Documento excluído");
    revalidateHealth();
  } catch (e) {
    return actionError(e);
  }
  redirect("/saude/documentos?excluido=1");
}

/* ───────────────────────── Equipe ───────────────────────── */

export async function saveContact(_prev: ActionState, fd: FormData): Promise<ActionState> {
  // Veio do cartão ou do Cuidar de mim? Volta para lá (só rotas da lista).
  const back = safeContactReturn(fd.get("voltar"));
  try {
    const p = parseForm(contactSchema, fd);
    if (!p.ok) return { error: p.error };
    const d = p.data;
    const ctx = await requireFamily("EDITOR");
    let childId: string | null = null;
    if (d.childId) {
      const child = await prisma.child.findFirst({ where: { id: d.childId, familyId: ctx.family.id }, select: { id: true } });
      if (!child) return { error: "Criança não encontrada nesta família." };
      childId = child.id;
    }
    const data = {
      name: d.name,
      kind: d.kind,
      childId,
      phone: d.phone ?? null,
      email: d.email ?? null,
      address: d.address ?? null,
      notes: encryptOpt(d.notes),
      isEmergency: d.isEmergency,
    };
    const kindLabel = labelOf(CONTACT_KINDS, d.kind, "Contato");
    if (d.id) {
      const existing = await prisma.contact.findFirst({ where: { id: d.id, familyId: ctx.family.id }, select: { id: true } });
      if (!existing) return { error: "Contato não encontrado. Ele pode ter sido excluído." };
      await prisma.contact.update({ where: { id: existing.id }, data });
      await audit(ctx, "UPDATE", "Contact", existing.id, `Contato editado (${kindLabel})`);
    } else {
      const row = await prisma.contact.create({ data: { ...data, familyId: ctx.family.id }, select: { id: true } });
      await audit(ctx, "CREATE", "Contact", row.id, `Contato cadastrado (${kindLabel})`);
    }
    // Contatos aparecem na agenda, no cartão de apresentação e na saúde
    revalidatePath("/", "layout");
  } catch (e) {
    return actionError(e);
  }
  redirect(back ?? "/saude/equipe?salvo=1");
}

const contactIdSchema = z.object({ id: idStr("Contato não encontrado.") });

export async function deleteContact(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(contactIdSchema, fd);
    if (!p.ok) return { error: p.error };
    const ctx = await requireFamily("EDITOR");
    const contact = await prisma.contact.findFirst({ where: { id: p.data.id, familyId: ctx.family.id }, select: { id: true, kind: true } });
    if (!contact) return { error: "Contato não encontrado. Ele pode já ter sido excluído." };
    // Compromissos ligados a ele continuam na agenda, só sem o profissional (onDelete: SetNull).
    await prisma.contact.delete({ where: { id: contact.id } });
    await audit(ctx, "DELETE", "Contact", contact.id, `Contato excluído (${labelOf(CONTACT_KINDS, contact.kind, "Contato")})`);
    revalidatePath("/", "layout");
  } catch (e) {
    return actionError(e);
  }
  redirect("/saude/equipe?excluido=1");
}

/* ───────────────────────── Perguntas ───────────────────────── */

export async function createQuestion(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(questionSchema, fd);
    if (!p.ok) return { error: p.error };
    const { ctx, child } = await requireChild(p.data.childId, "EDITOR");
    const pending = await prisma.question.count({ where: { childId: child.id, answeredAt: null } });
    if (pending >= 200) return { error: "Há muitas perguntas pendentes. Marque algumas como respondidas ou exclua as antigas." };
    const row = await prisma.question.create({
      data: { childId: child.id, text: encrypt(p.data.text), forKind: p.data.forKind ?? null },
      select: { id: true },
    });
    await audit(ctx, "CREATE", "Question", row.id, "Pergunta para consulta anotada");
    revalidateHealth();
    return { ok: "Pergunta anotada! Ela fica aqui até você levar à consulta." };
  } catch (e) {
    return actionError(e);
  }
}

export async function answerQuestion(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(answerSchema, fd);
    if (!p.ok) return { error: p.error };
    const { ctx, child } = await requireChild(p.data.childId, "EDITOR");
    const q = await prisma.question.findFirst({ where: { id: p.data.id, childId: child.id }, select: { id: true } });
    if (!q) return { error: "Pergunta não encontrada. Ela pode ter sido excluída." };
    await prisma.question.update({
      where: { id: q.id },
      data: { answer: encryptOpt(p.data.answer), answeredAt: new Date() },
    });
    await audit(ctx, "UPDATE", "Question", q.id, "Pergunta marcada como respondida");
    revalidateHealth();
    return { ok: "Pergunta respondida. 💙" };
  } catch (e) {
    return actionError(e);
  }
}

/** Volta a pergunta para "pendentes" (a resposta anotada fica guardada). */
export async function reopenQuestion(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(childItemSchema, fd);
    if (!p.ok) return { error: p.error };
    const { ctx, child } = await requireChild(p.data.childId, "EDITOR");
    const q = await prisma.question.findFirst({ where: { id: p.data.id, childId: child.id }, select: { id: true } });
    if (!q) return { error: "Pergunta não encontrada. Ela pode ter sido excluída." };
    await prisma.question.update({ where: { id: q.id }, data: { answeredAt: null } });
    await audit(ctx, "UPDATE", "Question", q.id, "Pergunta voltou para pendentes");
    revalidateHealth();
    return { ok: "A pergunta voltou para as pendentes." };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteQuestion(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(childItemSchema, fd);
    if (!p.ok) return { error: p.error };
    const { ctx, child } = await requireChild(p.data.childId, "EDITOR");
    const q = await prisma.question.findFirst({ where: { id: p.data.id, childId: child.id }, select: { id: true } });
    if (!q) return { error: "Pergunta não encontrada. Ela pode já ter sido excluída." };
    await prisma.question.delete({ where: { id: q.id } });
    await audit(ctx, "DELETE", "Question", q.id, "Pergunta excluída");
    revalidateHealth();
    return { ok: "Pergunta excluída." };
  } catch (e) {
    return actionError(e);
  }
}
