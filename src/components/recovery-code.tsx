"use client";

import { useActionState, useState } from "react";
import { generateRecoveryCodeAction } from "@/actions/auth";

/** Gera o código de recuperação e mostra uma única vez, com botão de copiar. */
export function RecoveryCodeGenerator({ hasCode }: { hasCode: boolean }) {
  const [state, action, pending] = useActionState(generateRecoveryCodeAction, undefined);
  const [copied, setCopied] = useState(false);
  if (state?.ok) {
    return (
      <div className="space-y-3">
        <div className="card p-4 text-center">
          <div className="text-[0.8rem] text-muted mb-1">Seu código de recuperação</div>
          <div className="num text-2xl font-bold tracking-widest select-all">{state.ok}</div>
        </div>
        <button
          type="button"
          className="btn btn-secondary w-full"
          onClick={() => {
            navigator.clipboard?.writeText(state.ok!).then(() => setCopied(true));
          }}
        >
          {copied ? "Copiado ✓" : "Copiar código"}
        </button>
        <p className="text-[0.82rem] text-muted">
          Anote em papel ou salve num lugar seguro. Ele não aparece de novo. Se você esquecer a senha, é com ele que você entra.
        </p>
      </div>
    );
  }
  return (
    <form action={action}>
      {state?.error && <p className="text-neg text-sm mb-2">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>
        {pending ? "Gerando…" : hasCode ? "Gerar um novo código (o antigo deixa de valer)" : "Gerar meu código de recuperação"}
      </button>
    </form>
  );
}
