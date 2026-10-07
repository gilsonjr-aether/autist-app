"use client";

import { Icon } from "@/components/icons";

/** Abre a janela de impressão (no celular, dá para escolher "Salvar como PDF"). Some no papel. */
export function ReportPrintButton({
  label = "Imprimir / salvar PDF",
  className = "btn btn-secondary",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <button type="button" className={`no-print ${className}`} onClick={() => window.print()}>
      <Icon name="printer" size={18} /> {label}
    </button>
  );
}
