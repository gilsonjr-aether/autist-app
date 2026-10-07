"use client";

import { Icon } from "@/components/icons";

/** Abre a janela de impressão do navegador (dá para escolher "Salvar como PDF"). */
export function PrintButton({ className = "btn btn-lg w-full" }: { className?: string }) {
  return (
    <button type="button" className={`no-print ${className}`} onClick={() => window.print()}>
      <Icon name="printer" size={20} /> Imprimir ou salvar PDF
    </button>
  );
}
