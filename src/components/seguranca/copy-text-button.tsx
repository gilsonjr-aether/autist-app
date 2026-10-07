"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";

/** Copia um texto (ex.: a chave da verificação em duas etapas). */
export function CopyTextButton({ text, label = "Copiar", className = "btn btn-secondary btn-sm" }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        navigator.clipboard
          ?.writeText(text)
          .then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
          })
          .catch(() => setCopied(false));
      }}
    >
      <Icon name={copied ? "check" : "file"} size={16} />
      <span aria-live="polite">{copied ? "Copiado" : label}</span>
    </button>
  );
}
