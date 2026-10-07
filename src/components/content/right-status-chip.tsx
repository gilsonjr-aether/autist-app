import { RIGHT_STATUS, optionOf } from "@/lib/constants";

const TONE: Record<string, string> = {
  EM_ANDAMENTO: "chip-warn",
  CONCLUIDO: "chip-pos",
  NEGADO: "",
  NAO_INICIADO: "",
};

/** Etiqueta da situação do pedido ("🟡 Em andamento"). */
export function RightStatusChip({ status }: { status: string }) {
  const opt = optionOf(RIGHT_STATUS, status) ?? RIGHT_STATUS[0];
  const style =
    opt.value === "NEGADO" ? { background: "color-mix(in srgb, var(--neg) 13%, transparent)", color: "var(--neg)" } : undefined;
  return (
    <span className={`chip ${TONE[opt.value] ?? ""}`} style={style}>
      <span aria-hidden="true">{opt.emoji}</span>
      {opt.label}
    </span>
  );
}
