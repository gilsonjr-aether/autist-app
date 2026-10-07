"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { actionError, requireChild, requireFamily, type ActionState, type FamilyContext } from "@/lib/access";
import { audit } from "@/lib/audit";
import { encryptOpt, randomToken } from "@/lib/crypto";
import { ATTENDANCE, EVENT_TYPES, labelOf } from "@/lib/constants";
import { addDays, parseLocalDate, parseLocalDateTime, todayKey } from "@/lib/dates";
import { parseForm } from "@/lib/forms";
import { expandOccurrences } from "@/lib/agenda";
import {
  FAMILY_SCOPE,
  PAST_ONLY_STATUSES,
  eventFormSchema,
  requiredChoice,
  type EventFormInput,
} from "@/lib/agenda-view";
import { isStrongCalendarToken } from "@/lib/ics";

/* ───────────── Validação ───────────── */

const idStr = (msg = "Registro inválido.") =>
  z.string({ required_error: msg, invalid_type_error: msg }).min(1, msg).max(64, msg).regex(/^[A-Za-z0-9_-]+$/, msg);

/** Converte o formulário em dados do banco, conferindo criança e profissional na família. */
async function toEventData(d: EventFormInput): Promise<
  | { error: string }
  | {
      ctx: FamilyContext;
      data: {
        childId: string | null;
        contactId: string | null;
        title: string;
        type: string;
        startsAt: Date;
        durationMin: number | null;
        allDay: boolean;
        location: string | null;
        notes: string | null;
        recurrence: string;
        recurrenceUntil: Date | null;
        remindMin: number;
      };
    }
> {
  let ctx: FamilyContext;
  let childId: string | null = null;
  if (d.childId && d.childId !== FAMILY_SCOPE) {
    const r = await requireChild(d.childId, "EDITOR");
    ctx = r.ctx;
    childId = r.child.id;
  } else {
    ctx = await requireFamily("EDITOR");
  }

  let contactId: string | null = null;
  if (d.contactId) {
    const contact = await prisma.contact.findFirst({ where: { id: d.contactId, familyId: ctx.family.id }, select: { id: true } });
    if (!contact) return { error: "Profissional não encontrado. Escolha outro ou cadastre na Equipe." };
    contactId = contact.id;
  }

  const recurrence = d.recurrence;
  return {
    ctx,
    data: {
      childId,
      contactId,
      title: d.title,
      type: d.type,
      startsAt: parseLocalDateTime(d.date, d.allDay ? "00:00" : d.time),
      durationMin: d.allDay ? null : (d.durationMin ?? null),
      allDay: d.allDay,
      location: d.location || null,
      notes: encryptOpt(d.notes),
      recurrence,
      recurrenceUntil: recurrence !== "NONE" && d.recurrenceUntil ? parseLocalDate(d.recurrenceUntil) : null,
      remindMin: Number(d.remindMin),
    },
  };
}

function revalidateAgenda(eventId?: string) {
  revalidatePath("/agenda");
  revalidatePath("/");
  if (eventId) revalidatePath(`/agenda/${eventId}`);
}

/** Busca um compromisso SEMPRE filtrando pela família ativa. */
async function findFamilyEvent(ctx: FamilyContext, id: string) {
  return prisma.event.findFirst({ where: { id, familyId: ctx.family.id, deletedAt: null } });
}

/* ───────────── Compromissos ───────────── */

export async function createEvent(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let id: string;
  try {
    const p = parseForm(eventFormSchema, fd);
    if (!p.ok) return { error: p.error };
    const r = await toEventData(p.data);
    if ("error" in r) return { error: r.error };
    const row = await prisma.event.create({
      data: { ...r.data, familyId: r.ctx.family.id, createdById: r.ctx.user.id },
      select: { id: true },
    });
    id = row.id;
    await audit(r.ctx, "CREATE", "Event", row.id, `Compromisso criado (${labelOf(EVENT_TYPES, r.data.type)})`);
    revalidateAgenda();
  } catch (e) {
    return actionError(e);
  }
  redirect(`/agenda/${id}?salvo=1`);
}

export async function updateEvent(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let id: string;
  try {
    const idParse = idStr().safeParse(fd.get("id"));
    if (!idParse.success) return { error: "Compromisso não encontrado." };
    const p = parseForm(eventFormSchema, fd);
    if (!p.ok) return { error: p.error };
    const r = await toEventData(p.data);
    if ("error" in r) return { error: r.error };
    const existing = await findFamilyEvent(r.ctx, idParse.data);
    if (!existing) return { error: "Compromisso não encontrado nesta família." };
    const newStart = r.data.startsAt;
    if (existing.recurrence === "NONE" && existing.startsAt.getTime() !== newStart.getTime()) {
      // Compromisso único mudou de horário: a presença anotada vai junto para
      // a nova data (senão o relatório conta duas vezes e o "Como foi?" volta).
      await prisma.$transaction(async (tx) => {
        await tx.event.update({ where: { id: existing.id }, data: r.data });
        const taken = await tx.eventAttendance.count({ where: { eventId: existing.id, occurrenceAt: newStart } });
        if (taken === 0) {
          await tx.eventAttendance.updateMany({
            where: {
              eventId: existing.id,
              occurrenceAt: existing.startsAt,
              // "Aconteceu"/"Faltamos" não vão para um horário que ainda não chegou.
              ...(newStart.getTime() > Date.now() ? { status: { notIn: [...PAST_ONLY_STATUSES] } } : {}),
            },
            data: { occurrenceAt: newStart },
          });
        }
      });
    } else {
      await prisma.event.update({ where: { id: existing.id }, data: r.data });
    }
    id = existing.id;
    await audit(r.ctx, "UPDATE", "Event", existing.id, `Compromisso editado (${labelOf(EVENT_TYPES, r.data.type)})`);
    revalidateAgenda(existing.id);
  } catch (e) {
    return actionError(e);
  }
  redirect(`/agenda/${id}?salvo=1`);
}

const idOnly = z.object({ id: idStr() });

/** Exclusão reversível (deletedAt): some da agenda e do calendário do celular. */
export async function deleteEvent(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(idOnly, fd);
    if (!p.ok) return { error: "Compromisso não encontrado." };
    const ctx = await requireFamily("EDITOR");
    const existing = await findFamilyEvent(ctx, p.data.id);
    if (!existing) return { error: "Compromisso não encontrado nesta família." };
    await prisma.event.update({ where: { id: existing.id }, data: { deletedAt: new Date() } });
    await audit(ctx, "DELETE", "Event", existing.id, `Compromisso excluído (${labelOf(EVENT_TYPES, existing.type)})`);
    revalidateAgenda(existing.id);
  } catch (e) {
    return actionError(e);
  }
  redirect("/agenda?excluido=1");
}

/** Encerra a repetição: as datas de hoje em diante saem da agenda; o histórico fica. */
export async function stopRecurrence(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let id: string;
  try {
    const p = parseForm(idOnly, fd);
    if (!p.ok) return { error: "Compromisso não encontrado." };
    const ctx = await requireFamily("EDITOR");
    const existing = await findFamilyEvent(ctx, p.data.id);
    if (!existing) return { error: "Compromisso não encontrado nesta família." };
    if (existing.recurrence === "NONE") return { error: "Este compromisso não se repete." };
    const today = parseLocalDate(todayKey());
    const yesterday = addDays(today, -1);
    if (existing.startsAt.getTime() >= today.getTime()) {
      return { error: "Este compromisso começa hoje ou depois. Para tirá-lo da agenda, use “Excluir”." };
    }
    if (existing.recurrenceUntil && existing.recurrenceUntil.getTime() <= yesterday.getTime()) {
      return { ok: "Este compromisso já tinha parado de se repetir." };
    }
    await prisma.event.update({ where: { id: existing.id }, data: { recurrenceUntil: yesterday } });
    await audit(ctx, "UPDATE", "Event", existing.id, "Repetição encerrada a partir de hoje");
    revalidateAgenda(existing.id);
    id = existing.id;
  } catch (e) {
    return actionError(e);
  }
  redirect(`/agenda/${id}?parou=1`);
}

/* ───────────── Presença ───────────── */

const attendanceSchema = z.object({
  eventId: idStr("Compromisso não encontrado."),
  occurrenceAt: z.string({ required_error: "Data inválida." }).max(40),
  status: requiredChoice(ATTENDANCE, "Escolha o que aconteceu"),
});

const occurrenceSchema = attendanceSchema.omit({ status: true });

/** Confere que `occurrenceAt` é mesmo uma data deste compromisso. */
function isRealOccurrence(
  event: { id: string; startsAt: Date; durationMin: number | null; allDay: boolean; recurrence: string; recurrenceUntil: Date | null },
  at: Date
): boolean {
  if (Number.isNaN(at.getTime())) return false;
  return expandOccurrences([event], at, new Date(at.getTime() + 1)).some((o) => o.start.getTime() === at.getTime());
}

/** Marca o que aconteceu numa data (upsert por compromisso + data). */
export async function recordAttendance(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(attendanceSchema, fd);
    if (!p.ok) return { error: p.error };
    const ctx = await requireFamily("EDITOR");
    const event = await findFamilyEvent(ctx, p.data.eventId);
    if (!event) return { error: "Compromisso não encontrado nesta família." };
    const at = new Date(p.data.occurrenceAt);
    if (!isRealOccurrence(event, at)) return { error: "Essa data não faz parte deste compromisso." };
    if ((PAST_ONLY_STATUSES as readonly string[]).includes(p.data.status) && at.getTime() > Date.now()) {
      return { error: "Só dá para marcar “Aconteceu” ou “Faltamos” depois que o horário chegar." };
    }
    await prisma.eventAttendance.upsert({
      where: { eventId_occurrenceAt: { eventId: event.id, occurrenceAt: at } },
      create: { eventId: event.id, occurrenceAt: at, status: p.data.status },
      update: { status: p.data.status },
    });
    await audit(ctx, "UPDATE", "EventAttendance", event.id, `Presença: ${labelOf(ATTENDANCE, p.data.status)}`);
    revalidateAgenda(event.id);
    const opt = ATTENDANCE.find((a) => a.value === p.data.status);
    return { ok: `Anotado: ${opt?.emoji ?? ""} ${opt?.label ?? ""}`.trim() };
  } catch (e) {
    return actionError(e);
  }
}

/** Desfaz o registro de presença de uma data. */
export async function clearAttendance(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(occurrenceSchema, fd);
    if (!p.ok) return { error: p.error };
    const ctx = await requireFamily("EDITOR");
    const event = await prisma.event.findFirst({ where: { id: p.data.eventId, familyId: ctx.family.id }, select: { id: true } });
    if (!event) return { error: "Compromisso não encontrado nesta família." };
    const at = new Date(p.data.occurrenceAt);
    if (Number.isNaN(at.getTime())) return { error: "Data inválida." };
    await prisma.eventAttendance.deleteMany({ where: { eventId: event.id, occurrenceAt: at } });
    await audit(ctx, "DELETE", "EventAttendance", event.id, "Registro de presença desfeito");
    revalidateAgenda(event.id);
    return { ok: "Registro desfeito." };
  } catch (e) {
    return actionError(e);
  }
}

/* ───────────── Calendário no celular ───────────── */

/**
 * Cria (ou troca) o link secreto do feed .ics. O link antigo para de
 * funcionar na hora. Só a responsável principal (OWNER) pode fazer isso.
 */
export async function rotateCalendarToken(_prev: ActionState, _fd: FormData): Promise<ActionState> {
  try {
    const ctx = await requireFamily("OWNER");
    const hadLink = isStrongCalendarToken(ctx.family.calendarToken);
    await prisma.family.update({ where: { id: ctx.family.id }, data: { calendarToken: randomToken(24) } });
    await audit(ctx, "UPDATE", "Family", ctx.family.id, hadLink ? "Link do calendário trocado" : "Link do calendário criado");
    revalidatePath("/agenda/assinar");
    return {
      ok: hadLink
        ? "Novo link criado. O link antigo parou de funcionar: assine de novo nos celulares que usavam o calendário."
        : "Link criado! Agora é só assinar no celular.",
    };
  } catch (e) {
    return actionError(e);
  }
}
