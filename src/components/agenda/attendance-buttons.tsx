import { ActionForm } from "@/components/action-form";
import { clearAttendance, recordAttendance } from "@/actions/agenda";
import { ATTENDANCE } from "@/lib/constants";

/**
 * Botões rápidos de presença ("Como foi?"). Cada botão envia o status
 * (name="status"); o ActionForm inclui o botão clicado no FormData.
 */
export function AttendanceButtons({
  eventId,
  occurrenceAt,
  only,
  label = "O que aconteceu?",
}: {
  eventId: string;
  occurrenceAt: Date;
  /** Limita as opções (ex.: datas futuras só podem ser canceladas/remarcadas). */
  only?: readonly string[];
  label?: string;
}) {
  const options = only ? ATTENDANCE.filter((a) => only.includes(a.value)) : ATTENDANCE;
  return (
    <ActionForm action={recordAttendance} className="space-y-2">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="occurrenceAt" value={occurrenceAt.toISOString()} />
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {options.map((o) => (
          <button key={o.value} type="submit" name="status" value={o.value} className="btn btn-secondary !px-3 !text-[0.88rem]">
            <span aria-hidden="true">{o.emoji}</span> {o.label}
          </button>
        ))}
      </div>
    </ActionForm>
  );
}

/** Desfaz um registro de presença. */
export function UndoAttendanceButton({ eventId, occurrenceAt }: { eventId: string; occurrenceAt: Date }) {
  return (
    <ActionForm action={clearAttendance} className="shrink-0">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="occurrenceAt" value={occurrenceAt.toISOString()} />
      <button type="submit" className="btn btn-ghost !px-3 !text-[0.85rem]">
        Desfazer
      </button>
    </ActionForm>
  );
}
