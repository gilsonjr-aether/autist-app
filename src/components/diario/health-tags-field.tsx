"use client";

import { useState } from "react";
import { HEALTH_TAGS } from "@/lib/constants";
import { ConvulsionNotice } from "./convulsion-notice";

/** Sintomas (múltipla escolha). Marcar "Crise convulsiva" mostra o aviso de emergência. */
export function HealthTagsField({ defaultValue = [] }: { defaultValue?: string[] }) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(defaultValue));
  const toggle = (value: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(value);
      else next.delete(value);
      return next;
    });

  return (
    <div className="space-y-3">
      <fieldset>
        <legend className="block text-[0.8rem] font-medium text-muted mb-1.5 ml-0.5">O que a criança teve?</legend>
        <div className="choices">
          {HEALTH_TAGS.map((o) => (
            <label key={o.value} className="choice">
              <input
                type="checkbox"
                name="healthTags[]"
                value={o.value}
                checked={selected.has(o.value)}
                onChange={(e) => toggle(o.value, e.target.checked)}
              />
              <span aria-hidden="true">{o.emoji}</span>
              <span>{o.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {selected.has("CONVULSAO") && <ConvulsionNotice />}
    </div>
  );
}
