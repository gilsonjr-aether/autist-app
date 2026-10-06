"use client";

import Link from "next/link";
import { useFormAction } from "./action-form";
import { loginAction, recoverAction, registerAction, verifyTwoFactorAction } from "@/actions/auth";

function ErrorText({ error }: { error?: string }) {
  return error ? (
    <p role="alert" className="text-neg text-[0.9rem]">
      {error}
    </p>
  ) : null;
}

export function LoginForm({ next }: { next?: string }) {
  const [state, onSubmit, pending] = useFormAction(loginAction);
  return (
    <form onSubmit={onSubmit} className="card p-5 space-y-4">
      <input type="hidden" name="next" value={next ?? "/"} />
      <div>
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" className="input" required autoComplete="email" inputMode="email" />
      </div>
      <div>
        <label htmlFor="password">Senha</label>
        <input id="password" name="password" type="password" className="input" required autoComplete="current-password" />
      </div>
      <ErrorText error={state?.error} />
      <button className="btn btn-lg w-full" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
      <p className="text-center text-[0.85rem]">
        <Link href="/recuperar" className="link">
          Esqueci a senha
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const [state, onSubmit, pending] = useFormAction(registerAction);
  return (
    <form onSubmit={onSubmit} className="card p-5 space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <div>
        <label htmlFor="name">Seu nome</label>
        <input id="name" name="name" className="input" required minLength={2} maxLength={80} autoComplete="name" />
      </div>
      <div>
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" className="input" required autoComplete="email" inputMode="email" />
      </div>
      <div>
        <label htmlFor="password">Crie uma senha</label>
        <input id="password" name="password" type="password" className="input" required minLength={8} maxLength={128} autoComplete="new-password" />
        <p className="text-[0.78rem] text-muted mt-1 ml-0.5">Mínimo de 8 caracteres, com letras e números.</p>
      </div>
      <label className="flex items-start gap-2.5 !text-[0.85rem] !text-[var(--text)] !font-normal !m-0 cursor-pointer">
        <input type="checkbox" name="consent" required className="mt-0.5 shrink-0" />
        <span>
          Sou mãe, pai ou responsável legal e autorizo o uso dos dados conforme os{" "}
          <Link href="/termos" className="link" target="_blank">
            termos de uso
          </Link>{" "}
          e a{" "}
          <Link href="/privacidade" className="link" target="_blank">
            política de privacidade
          </Link>
          .
        </span>
      </label>
      <ErrorText error={state?.error} />
      <button className="btn btn-lg w-full" disabled={pending}>
        {pending ? "Criando conta…" : "Criar conta"}
      </button>
    </form>
  );
}

export function TwoFactorForm({ next }: { next?: string }) {
  const [state, onSubmit, pending] = useFormAction(verifyTwoFactorAction);
  return (
    <form onSubmit={onSubmit} className="card p-5 space-y-4">
      <input type="hidden" name="next" value={next ?? "/"} />
      <div>
        <label htmlFor="code">Código de 6 dígitos</label>
        <input
          id="code"
          name="code"
          className="input text-center text-2xl tracking-[0.4em] num"
          required
          inputMode="numeric"
          pattern="\d{6}"
          maxLength={6}
          autoComplete="one-time-code"
          autoFocus
        />
      </div>
      <ErrorText error={state?.error} />
      <button className="btn btn-lg w-full" disabled={pending}>
        {pending ? "Confirmando…" : "Confirmar"}
      </button>
    </form>
  );
}

export function RecoverForm() {
  const [state, onSubmit, pending] = useFormAction(recoverAction);
  return (
    <form onSubmit={onSubmit} className="card p-5 space-y-4">
      <div>
        <label htmlFor="email">E-mail da conta</label>
        <input id="email" name="email" type="email" className="input" required autoComplete="email" />
      </div>
      <div>
        <label htmlFor="code">Código de recuperação</label>
        <input id="code" name="code" className="input uppercase tracking-wider" required placeholder="XXXX-XXXX-XXXX" autoComplete="off" />
      </div>
      <div>
        <label htmlFor="password">Nova senha</label>
        <input id="password" name="password" type="password" className="input" required minLength={8} autoComplete="new-password" />
      </div>
      <ErrorText error={state?.error} />
      <button className="btn btn-lg w-full" disabled={pending}>
        {pending ? "Aguarde…" : "Redefinir senha"}
      </button>
    </form>
  );
}
