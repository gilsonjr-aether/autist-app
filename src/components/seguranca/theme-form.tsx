"use client";

import { useRef } from "react";
import { useFormAction } from "@/components/action-form";
import type { ActionState } from "@/lib/access";
import { THEMES } from "@/lib/account";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

/** Tema claro/escuro/automático: salva assim que a pessoa toca. */
export function ThemeForm({ action, current }: { action: Action; current: string }) {
  const [state, onSubmit, pending] = useFormAction(action);
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form ref={ref} onSubmit={onSubmit} aria-busy={pending} className="space-y-2">
      <fieldset disabled={pending} className="min-w-0">
        <legend className="sr-only">Tema do aplicativo</legend>
        <div className="segmented">
          {THEMES.map((t) => (
            <label key={t.value} className="!min-h-[44px] gap-1.5" title={"hint" in t ? t.hint : undefined}>
              <input
                type="radio"
                name="theme"
                value={t.value}
                defaultChecked={current === t.value}
                onChange={() => ref.current?.requestSubmit()}
              />
              <span aria-hidden="true">{t.emoji}</span>
              {t.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div aria-live="polite" className="min-h-[1.25rem] text-[0.85rem]">
        {pending ? (
          <span className="text-muted">Salvando…</span>
        ) : state?.error ? (
          <span role="alert" className="text-neg font-medium">
            {state.error}
          </span>
        ) : state?.ok ? (
          <span className="text-pos font-medium">{state.ok}</span>
        ) : null}
      </div>
    </form>
  );
}
