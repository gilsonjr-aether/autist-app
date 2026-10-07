import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { Icon } from "@/components/icons";
import { SCALES } from "@/lib/selfcare";
import { saveCheckin } from "@/actions/cuidar";
import { ScaleField } from "./scale-field";

export type CheckinValues = {
  energy: number;
  stress: number;
  sleep: number;
  support: number | null;
  note: string | null;
};

/** Check-in do dia: 4 perguntas de um toque e um espaço opcional para escrever. */
export function CheckinForm({ initial, redo = false }: { initial?: CheckinValues | null; redo?: boolean }) {
  return (
    <ActionForm action={saveCheckin} className="space-y-6">
      {SCALES.map((s) => (
        <ScaleField key={s.key} scale={s} defaultValue={initial ? initial[s.key] : undefined} />
      ))}

      <details className="group" open={Boolean(initial?.note)}>
        <summary className="cursor-pointer list-none flex items-center gap-2 min-h-[44px] font-semibold text-accent">
          <span aria-hidden="true">✍️</span> Quer escrever algo?
          <span className="text-muted font-normal text-[0.85rem]">(opcional)</span>
          <Icon name="chevronRight" size={16} stroke={2.2} className="chev ml-auto rotate-when-open transition-transform" />
        </summary>
        <div className="pt-1">
          <label htmlFor="checkin-note" className="sr-only">
            O que você quiser escrever
          </label>
          <textarea
            id="checkin-note"
            name="note"
            className="input !py-2.5"
            rows={4}
            maxLength={1000}
            defaultValue={initial?.note ?? ""}
            placeholder="Um desabafo, algo bom que aconteceu, o que está pesando…"
          />
          <p className="text-[0.78rem] text-muted mt-1 ml-0.5">Só você vê. Fica guardado com criptografia.</p>
        </div>
      </details>

      <div className="space-y-2">
        <SubmitButton className="btn btn-lg w-full" pendingLabel="Guardando…">
          {redo ? "Atualizar meu check-in" : "Guardar meu check-in"}
        </SubmitButton>
        {redo && (
          <Link href="/cuidar" className="btn btn-ghost w-full">
            Deixar como estava
          </Link>
        )}
      </div>
    </ActionForm>
  );
}
