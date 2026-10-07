"use client";

import { useId, useState } from "react";

/**
 * Caixa de seleção grande que mostra campos extras quando marcada
 * ("Experimentou algo novo?", "É um marco do desenvolvimento").
 * Os campos escondidos continuam no formulário; a action só os usa quando
 * a caixa vem marcada. Não use `required` nos campos de dentro.
 */
export function RevealOnCheck({
  name,
  label,
  hint,
  defaultChecked = false,
  children,
}: {
  name: string;
  label: string;
  hint?: string;
  defaultChecked?: boolean;
  children: React.ReactNode;
}) {
  const [on, setOn] = useState(defaultChecked);
  const panelId = useId();
  return (
    <div>
      <label className="choice">
        <input
          type="checkbox"
          name={name}
          checked={on}
          onChange={(e) => setOn(e.target.checked)}
          aria-controls={panelId}
        />
        <span aria-hidden="true">{on ? "✅" : "⬜"}</span>
        <span>{label}</span>
      </label>
      {hint && <p className="text-[0.78rem] text-muted mt-1 ml-0.5">{hint}</p>}
      <div id={panelId} hidden={!on} className="mt-3 space-y-4 pl-3 border-l-2" style={{ borderColor: "var(--accent-soft)" }}>
        {children}
      </div>
    </div>
  );
}
