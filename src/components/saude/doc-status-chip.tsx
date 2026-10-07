import type { DocStatus } from "@/lib/documents";

/** Etiqueta da validade do documento: Vencido / Vence em X dias / Em dia / Sem validade. */
export function DocStatusChip({ status }: { status: DocStatus }) {
  const style: React.CSSProperties | undefined =
    status.tone === "neg"
      ? { background: "color-mix(in srgb, var(--neg) 14%, transparent)", color: "var(--neg)" }
      : undefined;
  const cls = status.tone === "warn" ? "chip chip-warn" : status.tone === "pos" ? "chip chip-pos" : "chip";
  return (
    <span className={cls} style={style}>
      {status.label}
    </span>
  );
}
