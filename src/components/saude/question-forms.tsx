import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit, SubmitButton } from "@/components/submit-button";
import { Field } from "@/components/ui";
import { answerQuestion, createQuestion, deleteQuestion, reopenQuestion } from "@/actions/saude";
import { CONTACT_KINDS } from "@/lib/constants";

/** Anotar uma pergunta nova (limpa o campo depois de salvar). */
export function NewQuestionForm({ childId, defaultKind }: { childId: string; defaultKind?: string }) {
  return (
    <div className="card p-4">
      <ActionForm action={createQuestion} resetOnSuccess className="space-y-3">
        <input type="hidden" name="childId" value={childId} />
        <Field label="Nova pergunta" htmlFor="q-text" hint="Fica protegida com criptografia.">
          <textarea
            id="q-text"
            name="text"
            className="input"
            rows={2}
            required
            maxLength={1000}
            placeholder="Ex.: Ele tem acordado à noite. Isso pode ter relação com o remédio novo?"
          />
        </Field>
        <Field label="Para qual profissional? (opcional)" htmlFor="q-kind">
          <select id="q-kind" name="forKind" className="input" defaultValue={defaultKind ?? ""}>
            <option value="">Qualquer um / ainda não sei</option>
            {CONTACT_KINDS.filter((k) => !["REDE_APOIO", "EMERGENCIA"].includes(k.value)).map((k) => (
              <option key={k.value} value={k.value}>
                {k.emoji} {k.label}
              </option>
            ))}
          </select>
        </Field>
        <SubmitButton className="btn w-full" pendingLabel="Anotando…">
          Anotar pergunta
        </SubmitButton>
      </ActionForm>
    </div>
  );
}

/** "Marcar como respondida", com a resposta (opcional). */
export function AnswerForm({ childId, id, defaultAnswer }: { childId: string; id: string; defaultAnswer?: string }) {
  return (
    <details className="no-print">
      <summary className="btn btn-sm btn-tinted inline-flex">✅ Marcar como respondida</summary>
      <div className="pt-3">
        <ActionForm action={answerQuestion} className="space-y-3">
          <input type="hidden" name="childId" value={childId} />
          <input type="hidden" name="id" value={id} />
          <Field label="O que o profissional respondeu? (opcional)" htmlFor={`a-${id}`} hint="Fica protegido com criptografia.">
            <textarea id={`a-${id}`} name="answer" className="input" rows={3} maxLength={2000} defaultValue={defaultAnswer ?? ""} />
          </Field>
          <SubmitButton className="btn btn-sm" pendingLabel="Salvando…">
            Salvar resposta
          </SubmitButton>
        </ActionForm>
      </div>
    </details>
  );
}

export function ReopenButton({ childId, id }: { childId: string; id: string }) {
  return (
    <ActionForm action={reopenQuestion} className="inline-block">
      <input type="hidden" name="childId" value={childId} />
      <input type="hidden" name="id" value={id} />
      <SubmitButton className="btn btn-sm btn-ghost" pendingLabel="Voltando…">
        ↩️ Voltar para pendentes
      </SubmitButton>
    </ActionForm>
  );
}

export function DeleteQuestionButton({ childId, id }: { childId: string; id: string }) {
  return (
    <ActionForm action={deleteQuestion} className="inline-block">
      <input type="hidden" name="childId" value={childId} />
      <input type="hidden" name="id" value={id} />
      <ConfirmSubmit className="btn btn-sm btn-danger" message="Excluir esta pergunta?">
        Excluir
      </ConfirmSubmit>
    </ActionForm>
  );
}
