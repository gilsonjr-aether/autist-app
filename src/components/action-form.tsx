"use client";

import { createContext, useActionState, useEffect, useRef, startTransition } from "react";
import type { ActionState } from "@/lib/access";

/** Estado "enviando" do ActionForm, lido pelo SubmitButton. */
export const FormPendingContext = createContext(false);

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

/**
 * Liga um formulário a uma server action SEM o reset automático do React 19
 * (que apagaria o que a pessoa digitou quando a action devolve erro).
 *   const [state, onSubmit, pending] = useFormAction(minhaAction);
 *   <form onSubmit={onSubmit}>…</form>
 */
export function useFormAction(action: Action) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => formAction(fd));
  };
  return [state, onSubmit, pending] as const;
}

/**
 * Formulário padrão para server actions: mostra erro/sucesso abaixo dos
 * campos e (opcional) limpa os campos quando dá certo. Os campos NÃO são
 * apagados quando há erro.
 *
 *   <ActionForm action={createEvent} resetOnSuccess className="space-y-4">
 *     …campos…
 *     <SubmitButton>Salvar</SubmitButton>
 *   </ActionForm>
 */
export function ActionForm({
  action,
  children,
  className = "space-y-4",
  resetOnSuccess = false,
  id,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  id?: string;
}) {
  const [state, onSubmit, pending] = useFormAction(action);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnSuccess && state?.ok) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} onSubmit={onSubmit} id={id} aria-busy={pending}>
      <FormPendingContext.Provider value={pending}>
        {/* className vai no fieldset para que "space-y-*" espace os campos */}
        <fieldset disabled={pending} className={`min-w-0 ${className}`}>
          {children}
          {state?.error && (
            <p role="alert" className="text-neg text-[0.9rem] font-medium">
              {state.error}
            </p>
          )}
          {state?.ok && (
            <p role="status" className="text-pos text-[0.9rem] font-medium">
              {state.ok}
            </p>
          )}
        </fieldset>
      </FormPendingContext.Provider>
    </form>
  );
}
