"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { createInvite, type InviteState } from "@/actions/familia";
import { FormPendingContext } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { Field, Notice } from "@/components/ui";
import { RELATIONS } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { INVITE_DAYS, INVITE_ROLES, ROLE_DETAILS, roleLabel } from "@/lib/invites";
import { CopyField } from "./copy-button";

const ROLE_EMOJI: Record<string, string> = { EDITOR: "✏️", VIEWER: "👀" };

/**
 * Novo convite. Quando dá certo, mostra o link UMA vez (o banco só guarda
 * o hash), com copiar e enviar pelo WhatsApp.
 */
export function InviteForm({ familyName }: { familyName: string }) {
  const [state, formAction, pending] = useActionState(createInvite, undefined);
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
      {created && <CreatedInvite state={created} familyName={familyName} onDone={() => setDismissed(created.url ?? null)} />}

      <form ref={ref} onSubmit={onSubmit} aria-busy={pending} hidden={Boolean(created)}>
        <FormPendingContext.Provider value={pending}>
          <fieldset disabled={pending} className="min-w-0 space-y-5">
            <Field label="Nome de quem vai receber" htmlFor="invite-label" hint="Só para você lembrar quem é. Ex.: Vó Maria, Paulo, Fono Ana.">
              <input
                id="invite-label"
                name="label"
                className="input"
                required
                maxLength={60}
                autoComplete="off"
                placeholder="Vó Maria"
              />
            </Field>
            <Field label="Quem é essa pessoa para a família?" htmlFor="invite-relation">
              <select id="invite-relation" name="relation" className="input" defaultValue="">
                <option value="">Prefiro não dizer</option>
                {RELATIONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </Field>
            <fieldset>
              <legend className="block text-[0.8rem] font-medium text-muted mb-1.5 ml-0.5">O que essa pessoa vai poder fazer?</legend>
              <div className="space-y-2">
                {INVITE_ROLES.map((r, i) => (
                  <label key={r.value} className="choice !flex !rounded-2xl w-full !items-start !py-3 !gap-3">
                    <input type="radio" name="role" value={r.value} defaultChecked={r.value === "EDITOR"} required={i === 0} />
                    <span className="text-xl leading-none mt-0.5" aria-hidden="true">
                      {ROLE_EMOJI[r.value]}
                    </span>
                    <span className="min-w-0">
                      <span className="block">{r.label}</span>
                      <span className="block text-[0.8rem] text-muted font-normal mt-0.5">
                        {ROLE_DETAILS[r.value]} {r.hint ? `Para: ${r.hint.toLowerCase()}.` : ""}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="text-[0.8rem] text-muted -mt-2 ml-0.5">
              O convite vale para uma pessoa e funciona por {INVITE_DAYS} dias. Você pode mudar o acesso ou cancelar quando
              quiser.
            </p>
            {state?.error && (
              <p role="alert" className="text-neg text-[0.9rem] font-medium">
                {state.error}
              </p>
            )}
            <SubmitButton className="btn btn-lg w-full" pendingLabel="Criando o convite…">
              Criar convite
            </SubmitButton>
          </fieldset>
        </FormPendingContext.Provider>
      </form>
    </div>
  );
}

function CreatedInvite({
  state,
  familyName,
  onDone,
}: {
  state: NonNullable<InviteState>;
  familyName: string;
  onDone: () => void;
}) {
  const url = state.url ?? "";
  const expiresAt = state.expiresAt ? new Date(state.expiresAt) : null;
  return (
    <div className="space-y-4" role="status" aria-live="polite">
      <div>
        <p className="font-semibold">✅ Convite criado{state.label ? ` para ${state.label}` : ""}</p>
        <p className="text-[0.85rem] text-muted mt-1">
          Ao abrir o link, a pessoa cria uma conta (ou entra) e passa a acompanhar a {familyName} como “
          {roleLabel(state.role ?? "VIEWER").toLowerCase()}”{expiresAt ? `. Funciona até ${formatDate(expiresAt)}.` : "."}
        </p>
      </div>
      <Notice tone="warn">
        <strong>Envie agora.</strong> Por segurança, o link só aparece esta vez. Se perder, cancele este convite e crie outro.
      </Notice>
      {state.whatsappUrl && (
        <a href={state.whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn btn-lg w-full">
          <span aria-hidden="true">💬</span> Enviar pelo WhatsApp
        </a>
      )}
      <CopyField value={url} label="Link do convite" buttonLabel="Copiar link" buttonClassName="btn btn-secondary w-full" />
      <button type="button" className="btn btn-ghost w-full" onClick={onDone}>
        Pronto, já enviei
      </button>
    </div>
  );
}
