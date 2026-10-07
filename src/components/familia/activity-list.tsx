import { EmptyState, List } from "@/components/ui";
import { formatDateTime, relativeDayLabel, formatTime } from "@/lib/dates";
import { activityEmoji, activityPhrase } from "@/lib/familia-activity";

export type ActivityItem = {
  id: string;
  actorName: string;
  action: string;
  entity: string;
  targetName: string | null;
  targetIsYou: boolean;
  summary: string | null;
  createdAt: Date;
};

function whenText(at: Date, now: Date): string {
  const day = relativeDayLabel(at, now);
  return day === "Hoje" || day === "Ontem" ? `${day}, ${formatTime(at)}` : formatDateTime(at);
}

/** Rodapé com a contagem certa: "A última ação…" ou "As últimas 12 ações…". */
export function activityCountText(n: number): string {
  return n === 1 ? "A última ação de quem participa da família." : `As últimas ${n} ações de quem participa da família.`;
}

/** "Quem fez o quê" na família, do mais recente para o mais antigo. */
export function ActivityList({ items, now }: { items: ActivityItem[]; now: Date }) {
  return (
    <List
      title="Atividade recente"
      footer={items.length > 0 ? `${activityCountText(items.length)} Cuidar de mim nunca aparece aqui.` : undefined}
    >
      {items.length === 0 ? (
        <EmptyState emoji="🕒">
          Aqui aparece quem registrou, editou ou convidou alguém — útil quando várias pessoas cuidam junto.
        </EmptyState>
      ) : (
        items.map((a) => (
          <div key={a.id} className="row !items-start">
            <span className="avatar !w-8 !h-8 text-base" aria-hidden="true">
              {activityEmoji(a.entity, a.action)}
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[0.93rem] leading-snug">
                <strong className="font-semibold">{a.actorName}</strong>{" "}
                {activityPhrase({ action: a.action, entity: a.entity, targetName: a.targetName, targetIsYou: a.targetIsYou })}
              </span>
              <span className="block text-[0.78rem] text-muted mt-0.5">
                <time dateTime={a.createdAt.toISOString()}>{whenText(a.createdAt, now)}</time>
                {a.summary ? ` · ${a.summary}` : ""}
              </span>
            </span>
          </div>
        ))
      )}
    </List>
  );
}
