"use client";

import { useState } from "react";
import { generateRecoveryCodeAction } from "@/actions/auth";
import { useFormAction } from "./action-form";

/**
 * Gera o código de recuperação e mostra uma única vez, com botão de copiar.
 * Pede a senha atual (e o código do aplicativo, se o 2FA estiver ligado),
 * porque o código permite redefinir a senha da conta.
 */
export function RecoveryCodeGenerator({ hasCode, needsTotp = false }: { hasCode: boolean; needsTotp?: boolean }) {
  const [state, onSubmit, pending] = useFormAction(generateRecoveryCodeAction);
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
    <form
      className="space-y-3"
      onSubmit={(e) => {
        if (hasCode && !window.confirm("Gerar um código novo faz o código antigo deixar de valer. Continuar?")) {
          e.preventDefault();
          return;
        }
        onSubmit(e);
      }}
    >
      <div>
        <label htmlFor="rc-password">Sua senha atual</label>
        <input id="rc-password" name="password" type="password" className="input" required autoComplete="current-password" />
      </div>
      {needsTotp && (
        <div>
          <label htmlFor="rc-code">Código do aplicativo autenticador</label>
          <input
            id="rc-code"
            name="code"
            className="input num tracking-[0.3em]"
            required
            inputMode="numeric"
            pattern="\d{6}"
            maxLength={6}
            autoComplete="one-time-code"
          />
        </div>
      )}
      {state?.error && (
        <p role="alert" className="text-neg text-sm">
          {state.error}
        </p>
      )}
      <button className="btn w-full" disabled={pending}>
        {pending ? "Gerando…" : hasCode ? "Gerar um novo código (o antigo deixa de valer)" : "Gerar meu código de recuperação"}
      </button>
    </form>
  );
}
