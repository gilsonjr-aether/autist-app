import Link from "next/link";
import {
  FOOD_STATUS,
  HEALTH_TAGS,
  HELPED,
  INTENSITY,
  LOCATIONS,
  MILESTONE_AREAS,
  SLEEP_QUALITY,
  TRIGGERS,
  optionOf,
  type Option,
} from "@/lib/constants";
import { formatDateTime, formatDuration, formatTime, formatWeekdayShort } from "@/lib/dates";
import { MAX_SLEEP_HOURS, moodOption, sleepMinutes, wakingsText } from "@/lib/diary";
import type { DecryptedLog } from "@/lib/diary-data";
import { Card, Chip, HealthDisclaimer } from "@/components/ui";
import { ConvulsionNotice } from "./convulsion-notice";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="row" style={{ alignItems: "flex-start" }}>
      <span className="text-muted text-[0.9rem] w-28 sm:w-32 shrink-0 pt-0.5">{label}</span>
      <span className="flex-1 min-w-0 text-[0.95rem] break-words">{children}</span>
    </div>
  );
}

function Opt({ list, value }: { list: readonly Option[]; value: string | number | null | undefined }) {
  const o = value === null || value === undefined ? undefined : optionOf(list, String(value));
  if (!o) return <span className="text-muted">Não informado</span>;
  return (
    <>
      {o.emoji && (
        <span className="mr-1" aria-hidden="true">
          {o.emoji}
        </span>
      )}
      {o.label}
    </>
  );
}

function Chips({ list, values, empty = "Nada marcado" }: { list: readonly Option[]; values: string[]; empty?: string }) {
  if (values.length === 0) return <span className="text-muted">{empty}</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {values.map((v) => {
        const o = optionOf(list, v);
        return (
          <Chip key={v}>
            {o?.emoji && <span aria-hidden="true">{o.emoji}</span>}
            {o?.label ?? v}
          </Chip>
        );
      })}
    </span>
  );
}

function TextBlock({ title, text }: { title: string; text: string | null }) {
  if (!text) return null;
  return (
    <Card title={title}>
      <p className="whitespace-pre-wrap break-words text-[0.98rem] leading-relaxed">{text}</p>
    </Card>
  );
}

/** Conteúdo completo de um registro (campos cifrados já decifrados). */
export function LogDetails({
  log,
  linkedMilestone,
}: {
  log: DecryptedLog;
  linkedMilestone?: { title: string; area: string } | null;
}) {
  switch (log.type) {
    case "CRISE": {
      const hasAbc = Boolean(log.antecedent || log.behavior || log.consequence);
      return (
        <>
          <div className="list">
            <Row label="Intensidade">
              <Opt list={INTENSITY} value={log.intensity} />
            </Row>
            <Row label="Duração">
              {log.durationMin !== null ? formatDuration(log.durationMin) : <span className="text-muted">Não informada</span>}
            </Row>
            <Row label="Onde">
              <Opt list={LOCATIONS} value={log.location} />
            </Row>
            <Row label="Gatilhos">
              <Chips list={TRIGGERS} values={log.triggers} />
            </Row>
            <Row label="O que ajudou">
              <Chips list={HELPED} values={log.helped} />
            </Row>
          </div>
          {hasAbc && (
            <Card title="Antes, durante e depois">
              <dl className="space-y-3">
                {[
                  ["Antes", log.antecedent],
                  ["Durante", log.behavior],
                  ["Depois", log.consequence],
                ]
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-[0.8rem] font-semibold text-muted uppercase tracking-wide">{k}</dt>
                      <dd className="whitespace-pre-wrap break-words mt-0.5">{v}</dd>
                    </div>
                  ))}
              </dl>
            </Card>
          )}
          <TextBlock title="Outras observações" text={log.note} />
        </>
      );
    }
    case "SONO": {
      const min = log.sleepStart && log.sleepEnd ? sleepMinutes(log.sleepStart, log.sleepEnd) : null;
      return (
        <>
          <div className="list">
            <Row label="Dormiu">
              {log.sleepStart ? `${formatWeekdayShort(log.sleepStart)} às ${formatTime(log.sleepStart)}` : "Não informado"}
            </Row>
            <Row label="Acordou">
              {log.sleepEnd ? `${formatWeekdayShort(log.sleepEnd)} às ${formatTime(log.sleepEnd)}` : "Não informado"}
            </Row>
            <Row label="Total">
              {min && min > 0 && min <= MAX_SLEEP_HOURS * 60 ? <strong>{formatDuration(min)}</strong> : "—"}
            </Row>
            <Row label="Despertares">
              {log.wakings !== null ? wakingsText(log.wakings) : <span className="text-muted">Não informado</span>}
            </Row>
            <Row label="Qualidade">
              <Opt list={SLEEP_QUALITY} value={log.sleepQuality} />
            </Row>
          </div>
          <TextBlock title="Observações" text={log.note} />
        </>
      );
    }
    case "ALIMENTACAO":
      return (
        <>
          <div className="list">
            <Row label="Como foi">
              <Opt list={FOOD_STATUS} value={log.foodStatus} />
            </Row>
            <Row label="O que comeu">
              {log.foods.length ? (
                <span className="flex flex-wrap gap-1.5">
                  {log.foods.map((f) => (
                    <Chip key={f}>{f}</Chip>
                  ))}
                </span>
              ) : (
                <span className="text-muted">Não informado</span>
              )}
            </Row>
          </div>
          <TextBlock title="Observações" text={log.note} />
        </>
      );
    case "HUMOR": {
      const m = moodOption(log.mood);
      return (
        <>
          <div className="card p-6 text-center">
            <div className="text-6xl" aria-hidden="true">
              {m?.emoji ?? "🙂"}
            </div>
            <p className="display text-xl mt-2">{m?.label ?? "Humor"}</p>
          </div>
          <TextBlock title="Anotação" text={log.note} />
        </>
      );
    }
    case "CONQUISTA": {
      const area = linkedMilestone ? optionOf(MILESTONE_AREAS, linkedMilestone.area) : undefined;
      return (
        <>
          <div className="card p-5 text-center">
            <div className="text-5xl" aria-hidden="true">
              🎉
            </div>
            <p className="whitespace-pre-wrap break-words text-[1.05rem] mt-3 leading-relaxed">{log.note}</p>
          </div>
          {linkedMilestone && (
            <div className="list">
              <Row label="Marco">
                <strong>{linkedMilestone.title}</strong>
              </Row>
              <Row label="Área">
                {area?.emoji && (
                  <span className="mr-1" aria-hidden="true">
                    {area.emoji}
                  </span>
                )}
                {area?.label ?? linkedMilestone.area}
              </Row>
            </div>
          )}
          <p className="text-[0.85rem] text-muted text-center">
            <Link href="/diario/conquistas" className="link">
              Ver todas as conquistas
            </Link>
          </p>
        </>
      );
    }
    case "SAUDE":
      return (
        <>
          {log.healthTags.includes("CONVULSAO") && <ConvulsionNotice compact />}
          <div className="list">
            <Row label="Sintomas">
              <Chips list={HEALTH_TAGS} values={log.healthTags} empty="Nenhum marcado" />
            </Row>
          </div>
          <TextBlock title="O que foi observado" text={log.note} />
          <HealthDisclaimer />
        </>
      );
    case "NOTA":
    default:
      return (
        <div className="card p-5">
          <p className="whitespace-pre-wrap break-words text-[1rem] leading-relaxed">{log.note ?? "—"}</p>
        </div>
      );
  }
}

/** "Registrado por Ana em 06/10/2026 14:30 · editado em …" */
export function LogMeta({ log, author }: { log: DecryptedLog; author: string }) {
  const edited = log.updatedAt.getTime() - log.createdAt.getTime() > 60_000;
  return (
    <p className="text-[0.8rem] text-muted text-center">
      Registrado {author ? `${author} ` : ""}em {formatDateTime(log.createdAt)}
      {edited && ` · editado em ${formatDateTime(log.updatedAt)}`}
    </p>
  );
}
