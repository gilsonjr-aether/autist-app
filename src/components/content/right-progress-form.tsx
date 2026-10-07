import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { ChoiceGroup, Field } from "@/components/ui";
import { RIGHT_STATUS } from "@/lib/constants";
import { PROTOCOL_MAX, RIGHT_NOTES_MAX } from "@/lib/content/progress-form";
import { saveRightProgress } from "@/actions/direitos";

/**
 * Acompanhamento de um direito para a criança ativa: situação, número de
 * protocolo e anotações (cifradas). Só aparece para quem pode editar.
 */
export function RightProgressForm({
  childId,
  childName,
  rightKey,
  initial,
}: {
  childId: string;
  childName: string;
  rightKey: string;
  initial: { status: string; protocol: string | null; notes: string | null } | null;
}) {
  return (
    <ActionForm action={saveRightProgress} className="space-y-5">
      <input type="hidden" name="childId" value={childId} />
      <input type="hidden" name="rightKey" value={rightKey} />
      <ChoiceGroup
        legend={`Como está o pedido de ${childName}?`}
        name="status"
        options={RIGHT_STATUS}
        defaultValue={initial?.status ?? "NAO_INICIADO"}
        required
      />
      <Field
        label="Número de protocolo (opcional)"
        htmlFor="protocol"
        hint="Anote o número que o órgão, a escola ou o plano informar. Ele é a prova do seu pedido."
      >
        <input
          id="protocol"
          name="protocol"
          className="input"
          maxLength={PROTOCOL_MAX}
          autoComplete="off"
          inputMode="text"
          placeholder="Ex.: 1234567890"
          defaultValue={initial?.protocol ?? ""}
        />
      </Field>
      <Field
        label="Anotações (opcional)"
        htmlFor="notes"
        hint="Datas, com quem você falou, o que falta fazer. 🔒 Fica protegido com criptografia."
      >
        <textarea
          id="notes"
          name="notes"
          className="input"
          rows={4}
          maxLength={RIGHT_NOTES_MAX}
          placeholder="Ex.: 12/10 entreguei o pedido na secretaria. Retorno prometido em 15 dias."
          defaultValue={initial?.notes ?? ""}
        />
      </Field>
      <SubmitButton className="btn btn-lg w-full" pendingLabel="Salvando…">
        Salvar acompanhamento
      </SubmitButton>
    </ActionForm>
  );
}
