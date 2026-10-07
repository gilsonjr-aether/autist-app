import "server-only";
import { decryptOpt } from "@/lib/crypto";
import { FAMILY_SCOPE, reminderValue } from "@/lib/agenda-view";
import { toLocalDateInput, toLocalTimeInput } from "@/lib/dates";
import type { EventFormValues } from "@/components/agenda/event-form";
import type { FamilyEvent } from "./data";

/** Opções do <select> "Para quem": crianças da família + "Toda a família". */
export function childSelectOptions(
  children: { id: string; name: string; nickname: string | null; emoji: string; archivedAt?: Date | null }[]
): { value: string; label: string }[] {
  return [
    ...children.map((c) => ({
      value: c.id,
      label: `${c.emoji} ${c.nickname || c.name}${c.archivedAt ? " (arquivada)" : ""}`,
    })),
    { value: FAMILY_SCOPE, label: "👨‍👩‍👧 Toda a família" },
  ];
}

/** Valores do formulário a partir de um compromisso salvo (editar/duplicar). */
export function valuesFromEvent(ev: FamilyEvent, overrides: Partial<EventFormValues> = {}): EventFormValues {
  return {
    title: ev.title,
    type: ev.type,
    childId: ev.childId ?? FAMILY_SCOPE,
    date: toLocalDateInput(ev.startsAt),
    time: ev.allDay ? "" : toLocalTimeInput(ev.startsAt),
    allDay: ev.allDay,
    durationMin: ev.durationMin ? String(ev.durationMin) : "",
    location: ev.location ?? "",
    contactId: ev.contactId ?? "",
    recurrence: ev.recurrence,
    recurrenceUntil: ev.recurrenceUntil ? toLocalDateInput(ev.recurrenceUntil) : "",
    remindMin: reminderValue(ev.remindMin),
    notes: decryptOpt(ev.notes) ?? "",
    ...overrides,
  };
}
