"use client";

import { useId, useState } from "react";

/**
 * Campo de senha com botão "Mostrar" — no celular é fácil errar uma letra
 * sem ver o que digitou.
 */
export function PasswordField({
  name,
  label,
  autoComplete,
  hint,
  minLength,
  required = true,
}: {
  name: string;
  label: string;
  autoComplete: "current-password" | "new-password";
  hint?: React.ReactNode;
  minLength?: number;
  required?: boolean;
}) {
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={show ? "text" : "password"}
          className="input !pr-24"
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required={required}
          minLength={minLength}
          maxLength={128}
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        <button
          type="button"
          className="absolute inset-y-0 right-0 min-w-[64px] px-3 text-[0.85rem] font-semibold text-accent rounded-r-[11px]"
          onClick={() => setShow((s) => !s)}
          aria-controls={id}
          aria-pressed={show}
          aria-label={show ? `Esconder ${label.toLowerCase()}` : `Mostrar ${label.toLowerCase()}`}
        >
          {show ? "Ocultar" : "Mostrar"}
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-[0.78rem] text-muted mt-1 ml-0.5">
          {hint}
        </p>
      )}
    </div>
  );
}
