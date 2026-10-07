import Link from "next/link";
import { Icon } from "@/components/icons";
import { formatTime, formatWeekdayShort, relativeDayLabel } from "@/lib/dates";
import { countByType, logTypeOption, plural } from "@/lib/diary";

export type TimelineEntry = {
  id: string;
  type: string;
  occurredAt: Date;
  summary: string;
  author: string;
};

/** Um dia da linha do tempo: cabeçalho com contagem e os registros do dia. */
export function TimelineDay({
  date,
  items,
  highlightId,
  now = new Date(),
}: {
  date: Date;
  items: TimelineEntry[];
  highlightId?: string;
  now?: Date;
}) {
  const rel = relativeDayLabel(date, now);
  const title = rel === "Hoje" || rel === "Ontem" ? `${rel} · ${formatWeekdayShort(date)}` : rel;
  const counts = countByType(items);
  return (
    <section aria-label={title}>
      <div className="flex items-end justify-between gap-2 mb-2">
        <h3 className="section-title !mb-0">{title}</h3>
        <p className="text-[0.78rem] text-muted mr-1">
          <span className="sr-only">{plural(items.length, "registro", "registros")}</span>
          <span aria-hidden="true">
            {counts.map((c) => (
              <span key={c.type} className="ml-2 whitespace-nowrap" title={c.label}>
                {c.emoji} {c.count}
              </span>
            ))}
          </span>
        </p>
      </div>
      <div className="list">
        {items.map((it) => (
          <TimelineRow key={it.id} entry={it} highlight={it.id === highlightId} />
        ))}
      </div>
    </section>
  );
}

export function TimelineRow({ entry, highlight = false }: { entry: TimelineEntry; highlight?: boolean }) {
  const t = logTypeOption(entry.type);
  return (
    <Link
      href={`/diario/${entry.id}`}
      id={`registro-${entry.id}`}
      className="row"
      style={highlight ? { background: "var(--accent-soft)" } : undefined}
      aria-current={highlight ? "true" : undefined}
    >
      <span className="avatar" style={{ background: `${t.color}22` }} aria-hidden="true">
        {t.emoji}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[0.95rem] leading-snug break-words">
          <span className="sr-only">{t.label}: </span>
          {entry.summary}
        </span>
        <span className="block text-[0.78rem] text-muted mt-0.5">
          {formatTime(entry.occurredAt)}
          {entry.author && ` · ${entry.author}`}
          {highlight && (
            <span className="chip chip-accent ml-2" aria-label="acabou de ser salvo">
              novo
            </span>
          )}
        </span>
      </span>
      <Icon name="chevronRight" size={16} stroke={2.2} className="chev" />
    </Link>
  );
}
