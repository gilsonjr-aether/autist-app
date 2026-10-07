import Link from "next/link";
import { Icon } from "@/components/icons";
import { completionsLabel, kindOption, periodOption, stepCountLabel } from "@/lib/routines";

export type RoutineCardData = {
  id: string;
  title: string;
  kind: string;
  period: string;
  emoji: string;
  stepCount: number;
  previewEmojis: string[];
  recentRuns: number;
};

/** Cartão de uma rotina na lista: abrir com a criança e editar. */
export function RoutineCard({ routine, canEdit, highlight = false }: { routine: RoutineCardData; canEdit: boolean; highlight?: boolean }) {
  const kind = kindOption(routine.kind);
  const period = periodOption(routine.period);
  const extra = routine.stepCount - routine.previewEmojis.length;
  const meta = [
    routine.kind !== "ROTINA" ? kind.label : null,
    routine.kind !== "ROTINA" && routine.period !== "QUALQUER" ? period.label : null,
    stepCountLabel(routine.kind, routine.stepCount),
  ].filter(Boolean);
  return (
    <article
      className="card p-4"
      aria-labelledby={`rotina-${routine.id}`}
      style={highlight ? { borderColor: "var(--accent)", boxShadow: "0 0 0 3px var(--accent-soft)" } : undefined}
    >
      <div className="flex items-start gap-3">
        <span className="avatar !w-12 !h-12 !text-[1.7rem]" aria-hidden="true">
          {routine.emoji}
        </span>
        <div className="flex-1 min-w-0">
          <h3 id={`rotina-${routine.id}`} className="font-semibold text-[1.02rem] leading-snug break-words">
            {routine.title}
          </h3>
          <p className="text-[0.82rem] text-muted">{meta.join(" · ")}</p>
          <p className={`text-[0.82rem] ${routine.recentRuns > 0 ? "text-pos font-medium" : "text-muted"}`}>
            {routine.recentRuns > 0 && <span aria-hidden="true">✓ </span>}
            {completionsLabel(routine.kind, routine.recentRuns)}
          </p>
        </div>
      </div>
      {routine.previewEmojis.length > 0 && (
        <p className="mt-2 text-xl tracking-wide truncate" aria-hidden="true">
          {routine.kind === "PRIMEIRO_DEPOIS" ? routine.previewEmojis.join(" ➜ ") : routine.previewEmojis.join(" ")}
          {extra > 0 && <span className="text-[0.85rem] text-muted align-middle"> +{extra}</span>}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <Link href={`/rotina/${routine.id}`} className="btn flex-1">
          <span aria-hidden="true">▶</span> Abrir com a criança
        </Link>
        <Link
          href={`/rotinas/${routine.id}`}
          className="btn btn-secondary"
          aria-label={canEdit ? `Editar ${routine.title}` : `Ver os passos de ${routine.title}`}
        >
          <Icon name={canEdit ? "pencil" : "eye"} size={18} />
          {canEdit ? "Editar" : "Ver"}
        </Link>
      </div>
    </article>
  );
}
