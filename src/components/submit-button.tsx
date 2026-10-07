"use client";

import { useContext } from "react";
import { useFormStatus } from "react-dom";
import { FormPendingContext } from "./action-form";

/** Botão de envio que se desabilita enquanto a action roda,
 *  evitando cliques repetidos que geram cadastros duplicados. */
export function SubmitButton({
  children,
  className = "btn",
  pendingLabel = "Salvando…",
}: {
  children: React.ReactNode;
  className?: string;
  pendingLabel?: string;
}) {
  const status = useFormStatus();
  const ctxPending = useContext(FormPendingContext);
  const pending = status.pending || ctxPending;
  return (
    <button className={className} disabled={pending} aria-busy={pending}>
      {pending ? pendingLabel : children}
    </button>
  );
}

/** Envio que pede confirmação antes (ex.: excluir). */
export function ConfirmSubmit({
  children,
  message,
  className = "btn btn-danger",
}: {
  children: React.ReactNode;
  message: string;
  className?: string;
}) {
  const status = useFormStatus();
  const ctxPending = useContext(FormPendingContext);
  const pending = status.pending || ctxPending;
  return (
    <button
      className={className}
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
