import Link from "next/link";
import type { Option } from "@/lib/constants";
import { Icon } from "./icons";

/** Cartão com título de seção acima (estilo lista agrupada do iOS). */
export function Card({
  title,
  action,
  children,
  className = "",
  footer,
}: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  footer?: React.ReactNode;
}) {
  return (
    <section>
      {(title || action) && (
        <div className="flex items-end justify-between gap-2 mb-2">
          {title ? <h2 className="section-title !mb-0">{title}</h2> : <span />}
          {action}
        </div>
      )}
      <div className={`card p-4 ${className}`}>{children}</div>
      {footer && <p className="section-footer">{footer}</p>}
    </section>
  );
}

/** Lista agrupada (linhas com separador). Filhos: <LinkRow/>, <div className="row">…</div>. */
export function List({ title, action, children, footer }: { title?: string; action?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <section>
      {(title || action) && (
        <div className="flex items-end justify-between gap-2 mb-2">
          {title ? <h2 className="section-title !mb-0">{title}</h2> : <span />}
          {action}
        </div>
      )}
      <div className="list">{children}</div>
      {footer && <p className="section-footer">{footer}</p>}
    </section>
  );
}

/** Título de página com link de voltar opcional e ação à direita. */
export function PageHeader({
  title,
  back,
  backLabel = "Voltar",
  subtitle,
  action,
  emoji,
}: {
  title: string;
  back?: string;
  backLabel?: string;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  emoji?: string;
}) {
  return (
    <header className="mb-6">
      {back && (
        <Link href={back} className="no-print inline-flex items-center gap-0.5 -ml-1.5 mb-2 h-8 text-accent font-medium">
          <Icon name="chevronLeft" size={22} stroke={2} />
          {backLabel}
        </Link>
      )}
      <div className="flex items-end justify-between gap-3">
        <h1 className="page-title">
          {emoji && <span className="mr-2" aria-hidden="true">{emoji}</span>}
          {title}
        </h1>
        {action && <div className="no-print shrink-0">{action}</div>}
      </div>
      {subtitle && <div className="text-muted mt-1.5 text-[0.95rem]">{subtitle}</div>}
    </header>
  );
}

export function EmptyState({ emoji, children, action }: { emoji?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="text-center py-8 px-4">
      {emoji && <div className="text-4xl mb-3" aria-hidden="true">{emoji}</div>}
      <p className="text-[0.95rem] text-muted">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Linha de lista agrupada que leva a outra tela. */
export function LinkRow({
  href,
  icon,
  emoji,
  title,
  subtitle,
  value,
}: {
  href: string;
  icon?: React.ReactNode;
  emoji?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  value?: React.ReactNode;
}) {
  return (
    <Link href={href} className="row">
      {icon}
      {emoji && <span className="avatar" aria-hidden="true">{emoji}</span>}
      <span className="flex-1 min-w-0">
        <span className="block truncate">{title}</span>
        {subtitle && <span className="block text-[0.8rem] text-muted truncate">{subtitle}</span>}
      </span>
      {value !== undefined && <span className="text-muted num text-[0.9rem]">{value}</span>}
      <Icon name="chevronRight" size={16} stroke={2.2} className="chev" />
    </Link>
  );
}

/** Aviso destacado. tone: info (padrão) | warn | danger | pos */
export function Notice({
  tone = "info",
  title,
  children,
  className = "",
}: {
  tone?: "info" | "warn" | "danger" | "pos";
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const cls = tone === "info" ? "notice" : `notice notice-${tone}`;
  return (
    <div className={`${cls} ${className}`} role={tone === "danger" ? "alert" : undefined}>
      {title && <p className="font-semibold mb-0.5">{title}</p>}
      <div>{children}</div>
    </div>
  );
}

/** Lembrete fixo de que o app não substitui profissional. */
export function HealthDisclaimer({ className = "" }: { className?: string }) {
  return (
    <p className={`text-[0.8rem] text-muted ${className}`}>
      O Caminho Azul ajuda a organizar o cuidado. Ele não faz diagnóstico, não indica tratamento e não
      substitui a equipe de saúde da criança.
    </p>
  );
}

/** Campo com rótulo. */
export function Field({
  label,
  htmlFor,
  hint,
  children,
  className = "",
}: {
  label: string;
  htmlFor?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <p className="text-[0.78rem] text-muted mt-1 ml-0.5">{hint}</p>}
    </div>
  );
}

/**
 * Grupo de botões de escolha (radio ou checkbox) a partir de opções.
 * Para checkbox o nome recebe "[]" automaticamente (lido como lista por parseForm).
 */
export function ChoiceGroup({
  name,
  options,
  type = "radio",
  defaultValue,
  size = "md",
  required,
  legend,
}: {
  name: string;
  options: readonly Option[];
  type?: "radio" | "checkbox";
  defaultValue?: string | string[] | null;
  size?: "md" | "lg";
  required?: boolean;
  legend?: string;
}) {
  const selected = new Set(Array.isArray(defaultValue) ? defaultValue : defaultValue ? [defaultValue] : []);
  const inputName = type === "checkbox" ? `${name}[]` : name;
  return (
    <fieldset>
      {legend && <legend className="block text-[0.8rem] font-medium text-muted mb-1.5 ml-0.5">{legend}</legend>}
      <div className="choices">
        {options.map((o, i) => (
          <label key={o.value} className={`choice ${size === "lg" ? "choice-lg" : ""}`} title={o.hint}>
            <input
              type={type}
              name={inputName}
              value={o.value}
              defaultChecked={selected.has(o.value)}
              required={required && type === "radio" && i === 0}
            />
            {o.emoji && <span className={size === "lg" ? "emoji" : ""} aria-hidden="true">{o.emoji}</span>}
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Chip({ children, tone }: { children: React.ReactNode; tone?: "accent" | "warn" | "pos" }) {
  return <span className={`chip ${tone ? `chip-${tone}` : ""}`}>{children}</span>;
}

export function ProgressBar({ pct, color, label = "Progresso" }: { pct: number; color?: string; label?: string }) {
  return (
    <div className="bar-track" role="progressbar" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className="bar-fill" style={{ width: `${Math.min(100, Math.max(0, pct))}%`, background: color }} />
    </div>
  );
}

/** Número em destaque com rótulo (painéis). */
export function Stat({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: string; tone?: "pos" | "neg" | "warn" | "accent" }) {
  return (
    <div className="card p-4">
      <div className="text-[0.8rem] text-muted mb-1">{label}</div>
      <div className={`num text-2xl font-bold tracking-tight ${tone ? `text-${tone}` : ""}`}>{value}</div>
      {sub && <div className="text-xs text-muted mt-1">{sub}</div>}
    </div>
  );
}
