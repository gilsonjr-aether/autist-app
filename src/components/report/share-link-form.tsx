"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { createShareLink, type ShareLinkState } from "@/actions/relatorios";
import { FormPendingContext } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { CopyLink } from "@/components/agenda/copy-link";
import { ChoiceGroup, Field, Notice } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { SHARE_PERIODS, SHARE_VALIDITY, sharePeriodText, whatsappShareUrl } from "@/lib/report-utils";

/**
 * Formulário de novo link de leitura. Quando dá certo, mostra o endereço
 * completo UMA vez (o banco só guarda o hash), com copiar e WhatsApp.
 */
export function ShareLinkForm({ childId, childName }: { childId: string; childName: string }) {
  const [state, formAction, pending] = useActionState(createShareLink, undefined);
  const ref = useRef<HTMLFormElement>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);

  useEffect(() => {
    if (state?.url) ref.current?.reset();
  }, [state]);

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  };

  const created = state?.url && state.url !== dismissed ? state : null;

  return (
    <div className="space-y-5">
      {created && <CreatedLink state={created} childName={childName} onDone={() => setDismissed(created.url ?? null)} />}

      <form ref={ref} onSubmit={onSubmit} aria-busy={pending}>
        <FormPendingContext.Provider value={pending}>
          <fieldset disabled={pending} className="min-w-0 space-y-5">
            <input type="hidden" name="childId" value={childId} />
            <Field
              label="Para quem é o link?"
              htmlFor="share-label"
              hint="Só para você lembrar depois. Ex.: Dra. Ana – neuro, Fono da Bia, Escola."
            >
              <input
                id="share-label"
                name="label"
                className="input"
                required
                maxLength={60}
                placeholder="Dra. Ana – neuro"
                autoComplete="off"
              />
            </Field>
            <ChoiceGroup legend="O que o link mostra" name="periodDays" options={SHARE_PERIODS} defaultValue="30" required />
            <ChoiceGroup legend="O link funciona por" name="validDays" options={SHARE_VALIDITY} defaultValue="7" required />
            <p className="text-[0.8rem] text-muted -mt-2 ml-0.5">
              Depois disso ele para de funcionar sozinho. Você também pode cancelar antes.
            </p>
            {state?.error && (
              <p role="alert" className="text-neg text-[0.9rem] font-medium">
                {state.error}
              </p>
            )}
            <SubmitButton className="btn btn-lg w-full" pendingLabel="Criando o link…">
              Criar link de leitura
            </SubmitButton>
          </fieldset>
        </FormPendingContext.Provider>
      </form>
    </div>
  );
}

function CreatedLink({
  state,
  childName,
  onDone,
}: {
  state: NonNullable<ShareLinkState>;
  childName: string;
  onDone: () => void;
}) {
  const url = state.url ?? "";
  const expiresAt = state.expiresAt ? new Date(state.expiresAt) : null;
  return (
    <div className="card p-4 space-y-4" role="status" aria-live="polite">
      <div>
        <p className="font-semibold">✅ Link criado{state.label ? ` para ${state.label}` : ""}</p>
        <p className="text-[0.85rem] text-muted mt-1">
          Mostra o relatório de {childName} com os registros dos {sharePeriodText(state.periodDays ?? 30)}, contados a partir
          do dia em que for aberto
          {expiresAt ? `. Funciona até ${formatDate(expiresAt)}.` : "."}
        </p>
      </div>
      <Notice tone="warn">
        <strong>Copie ou envie agora.</strong> Por segurança, o endereço completo só aparece esta vez. Se perder, é só cancelar
        este link e criar outro.
      </Notice>
      <CopyLink value={url} label="Endereço do relatório" />
      {expiresAt && (
        <a
          href={whatsappShareUrl(url, expiresAt)}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-secondary w-full"
        >
          <span aria-hidden="true">💬</span> Enviar pelo WhatsApp
        </a>
      )}
      <button type="button" className="btn btn-ghost w-full" onClick={onDone}>
        Pronto, já enviei
      </button>
    </div>
  );
}
