import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { Field } from "@/components/ui";
import { saveDocument } from "@/actions/saude";
import { DOC_KINDS } from "@/lib/constants";
import { todayKey } from "@/lib/dates";

export type DocumentFormValues = {
  id?: string;
  kind: string;
  title: string;
  issuer: string;
  issuedAt: string;
  expiresAt: string;
  location: string;
  notes: string;
};

/** Cadastro e edição de documento com validade. */
export function DocumentForm({ childId, values }: { childId: string; values: DocumentFormValues }) {
  const editing = Boolean(values.id);
  return (
    <ActionForm action={saveDocument} className="space-y-6">
      <input type="hidden" name="childId" value={childId} />
      {values.id && <input type="hidden" name="id" value={values.id} />}

      <section className="card p-4 space-y-4" aria-label="Documento">
        <Field label="Tipo de documento" htmlFor="doc-kind">
          <select id="doc-kind" name="kind" className="input" required defaultValue={values.kind}>
            {DOC_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.emoji} {k.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Nome (opcional)" htmlFor="doc-title" hint="Se deixar em branco, usamos o tipo. Ex.: Laudo do neuropediatra.">
          <input id="doc-title" name="title" className="input" maxLength={100} autoComplete="off" defaultValue={values.title} />
        </Field>
        <Field label="Quem emitiu (opcional)" htmlFor="doc-issuer">
          <input
            id="doc-issuer"
            name="issuer"
            className="input"
            maxLength={100}
            autoComplete="off"
            placeholder="Ex.: Dr. Caio, Clínica Crescer, Prefeitura"
            defaultValue={values.issuer}
          />
        </Field>
      </section>

      <section className="card p-4 space-y-4" aria-label="Datas">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Emitido em" htmlFor="doc-issued">
            <input id="doc-issued" name="issuedAt" type="date" className="input" min="1990-01-01" max={todayKey()} defaultValue={values.issuedAt} />
          </Field>
          <Field label="Vale até" htmlFor="doc-expires">
            <input id="doc-expires" name="expiresAt" type="date" className="input" min="1990-01-01" max="2100-12-31" defaultValue={values.expiresAt} />
          </Field>
        </div>
        <p className="text-[0.78rem] text-muted -mt-1 ml-0.5">
          Com a validade preenchida, o app avisa 30 dias antes de vencer. Sem validade, ele fica como “Sem validade”.
        </p>
      </section>

      <section className="card p-4 space-y-4" aria-label="Onde está">
        <Field label="Onde está guardado (opcional)" htmlFor="doc-location" hint="Para achar rápido quando pedirem.">
          <input
            id="doc-location"
            name="location"
            className="input"
            maxLength={120}
            autoComplete="off"
            placeholder="Ex.: pasta azul, e-mail da clínica, Google Drive"
            defaultValue={values.location}
          />
        </Field>
        <Field label="Observações (opcional)" htmlFor="doc-notes" hint="Fica protegido com criptografia.">
          <textarea
            id="doc-notes"
            name="notes"
            className="input"
            rows={3}
            maxLength={2000}
            placeholder="Ex.: pedir relatório novo na consulta de março"
            defaultValue={values.notes}
          />
        </Field>
      </section>

      <SubmitButton className="btn btn-lg w-full" pendingLabel="Salvando…">
        {editing ? "Salvar alterações" : "Salvar documento"}
      </SubmitButton>
    </ActionForm>
  );
}
