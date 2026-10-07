import Link from "next/link";
import { Icon } from "@/components/icons";

export type RowStatus = "ok" | "todo" | "info" | "alert";

const STYLE: Record<RowStatus, { icon: string; color: string; sr: string }> = {
  ok: { icon: "check", color: "var(--pos)", sr: "Feito." },
  todo: { icon: "alert", color: "var(--warn)", sr: "Pendente." },
  info: { icon: "clock", color: "var(--accent)", sr: "" },
  alert: { icon: "alert", color: "var(--neg)", sr: "Atenção." },
};

/** Bolinha colorida com ícone (verde = feito, amarelo = falta, vermelho = atenção). */
export function StatusIcon({ status, icon }: { status: RowStatus; icon?: string }) {
  const s = STYLE[status];
  return (
    <span
      className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center"
      style={{ background: `color-mix(in srgb, ${s.color} 15%, transparent)`, color: s.color }}
      aria-hidden="true"
    >
      <Icon name={icon ?? s.icon} size={18} stroke={2.2} />
    </span>
  );
}

/** Linha de checklist que leva à tela onde a pessoa resolve o item. */
export function StatusRow({
  href,
  status,
  title,
  subtitle,
  icon,
}: {
  href: string;
  status: RowStatus;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: string;
}) {
  return (
    <Link href={href} className="row">
      <StatusIcon status={status} icon={icon} />
      <span className="flex-1 min-w-0">
        {STYLE[status].sr && <span className="sr-only">{STYLE[status].sr} </span>}
        <span className="block font-medium">{title}</span>
        {subtitle && <span className="block text-[0.82rem] text-muted">{subtitle}</span>}
      </span>
      <Icon name="chevronRight" size={16} stroke={2.2} className="chev" />
    </Link>
  );
}

/** Etiqueta "Ativa"/"Desligada" com cor. */
export function OnOffChip({ on, onLabel = "Ativa", offLabel = "Desligada" }: { on: boolean; onLabel?: string; offLabel?: string }) {
  return <span className={`chip ${on ? "chip-pos" : "chip-warn"}`}>{on ? `✓ ${onLabel}` : offLabel}</span>;
}
