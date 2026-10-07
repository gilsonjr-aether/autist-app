import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { Field, Notice } from "@/components/ui";
import { saveMedication } from "@/actions/saude";
import { MED_PRESCRIBED_NOTICE } from "@/lib/medications";
import { TimesField } from "./times-field";

export type MedicationFormValues = {
  id?: string;
  name: string;
  dosage: string;
  times: string[];
  prescriber: string;
  startDate: string;
  endDate: string;
  notes: string;
  active: boolean;
};

/** Cadastro e edição de remédio prescrito. */
export function MedicationForm({ childId, values }: { childId: string; values: MedicationFormValues }) {
  const editing = Boolean(values.id);
  return (
    <ActionForm action={saveMedication} className="space-y-6">
      <input type="hidden" name="childId" value={childId} />
      {values.id && <input type="hidden" name="id" value={values.id} />}

      <Notice tone="warn" title="Só o que foi prescrito">
        {MED_PRESCRIBED_NOTICE}
      </Notice>

      <section className="card p-4 space-y-4" aria-label="Remédio">
        <Field label="Nome do remédio" htmlFor="med-name" hint="Como está na receita ou na caixa.">
          <input id="med-name" name="name" className="input" required maxLength={80} autoComplete="off" defaultValue={values.name} />
        </Field>
        <Field label="Dose prescrita" htmlFor="med-dosage" hint="Ex.: 5 mg, 2 gotas, 1 comprimido, 2,5 ml.">
          <input id="med-dosage" name="dosage" className="input" required maxLength={60} autoComplete="off" defaultValue={values.dosage} />
        </Field>
        <TimesField initial={values.times} startWithEmptyRow={!editing} />
        {editing && values.active && (
          <p className="text-[0.8rem] text-muted">
            Mudou o horário na receita? Os horários novos valem a partir de hoje. Os dias anteriores ficam guardados com os
            horários de antes, para o histórico e o relatório continuarem certos.
          </p>
        )}
      </section>

      <section className="card p-4 space-y-4" aria-label="Receita">
        <Field label="Quem prescreveu (opcional)" htmlFor="med-prescriber">
          <input
            id="med-prescriber"
            name="prescriber"
            className="input"
            maxLength={80}
            autoComplete="off"
            placeholder="Ex.: Dra. Ana, neuropediatra"
            defaultValue={values.prescriber}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Começou em" htmlFor="med-start">
            <input id="med-start" name="startDate" type="date" className="input" min="2000-01-01" defaultValue={values.startDate} />
          </Field>
          <Field label="Termina em (opcional)" htmlFor="med-end">
            <input id="med-end" name="endDate" type="date" className="input" min="2000-01-01" defaultValue={values.endDate} />
          </Field>
        </div>
        {!values.active && (
          <p className="text-[0.8rem] text-muted">Este remédio está encerrado. Para voltar a usar, use “Reativar” na tela do remédio.</p>
        )}
        <Field label="Observações (opcional)" htmlFor="med-notes" hint="Fica protegido com criptografia.">
          <textarea
            id="med-notes"
            name="notes"
            className="input"
            rows={3}
            maxLength={2000}
            placeholder="Ex.: dar depois do café da manhã, como está na receita"
            defaultValue={values.notes}
          />
        </Field>
      </section>

      <SubmitButton className="btn btn-lg w-full" pendingLabel="Salvando…">
        {editing ? "Salvar alterações" : "Cadastrar remédio"}
      </SubmitButton>
    </ActionForm>
  );
}
