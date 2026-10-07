import { ActionForm } from "@/components/action-form";
import { recordDose, undoDose } from "@/actions/saude";
import { Chip } from "@/components/ui";
import { SLOT_STATE_TEXT, type SlotState } from "@/lib/medications";

type SlotRef = { childId: string; medicationId: string; day: string; time: string };

function Hidden({ slot }: { slot: SlotRef }) {
  return (
    <>
      <input type="hidden" name="childId" value={slot.childId} />
      <input type="hidden" name="medicationId" value={slot.medicationId} />
      <input type="hidden" name="day" value={slot.day} />
      <input type="hidden" name="time" value={slot.time} />
    </>
  );
}

/** ✅ Dada / ⏭️ Não foi dada. O ActionForm envia o botão clicado (name="status"). */
export function DoseButtons({ slot, label }: { slot: SlotRef; label: string }) {
  return (
    <ActionForm action={recordDose} className="space-y-2">
      <Hidden slot={slot} />
      <div className="grid grid-cols-2 gap-2" role="group" aria-label={label}>
        <button type="submit" name="status" value="DADA" className="btn btn-tinted !px-3">
          <span aria-hidden="true">✅</span> Dada
        </button>
        <button type="submit" name="status" value="PULADA" className="btn btn-secondary !px-3">
          <span aria-hidden="true">⏭️</span> Não foi dada
        </button>
      </div>
    </ActionForm>
  );
}

/** Desfaz a marcação de um horário. */
export function UndoDoseButton({ slot, label }: { slot: SlotRef; label: string }) {
  return (
    <ActionForm action={undoDose} className="shrink-0">
      <Hidden slot={slot} />
      <button type="submit" className="btn btn-ghost btn-sm" aria-label={label}>
        Desfazer
      </button>
    </ActionForm>
  );
}

/** Etiqueta da situação da dose (Dada, Não foi dada, Está na hora…). */
export function SlotStateChip({ state }: { state: SlotState }) {
  const s = SLOT_STATE_TEXT[state];
  return (
    <Chip tone={s.tone}>
      <span aria-hidden="true">{s.emoji}</span> {s.label}
    </Chip>
  );
}
