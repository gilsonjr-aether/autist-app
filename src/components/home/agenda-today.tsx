import Link from "next/link";
import { LinkRow } from "@/components/ui";
import { OccurrenceRow, TypeAvatar } from "@/components/agenda/occurrence-row";
import { AttendanceButtons } from "@/components/agenda/attendance-buttons";
import { tracksAttendance } from "@/lib/agenda-view";
import { formatTime, relativeDayLabel } from "@/lib/dates";
import { PENDING_ON_HOME, TODAY_ON_HOME } from "@/lib/home-logic";
import type { HomeOccurrence } from "@/lib/home";

/** "Hoje": compromissos do dia da criança ativa e da família toda. */
export function TodayAgenda({
  occurrences,
  attendance,
  now,
  canEdit,
}: {
  occurrences: HomeOccurrence[];
  attendance: Map<string, string>;
  now: Date;
  canEdit: boolean;
}) {
  const shown = occurrences.slice(0, TODAY_ON_HOME);
  const more = occurrences.length - shown.length;
  return (
    <section aria-labelledby="hoje-title">
      <div className="flex items-end justify-between gap-2 mb-2">
        <h2 id="hoje-title" className="section-title !mb-0">
          Hoje
        </h2>
        <Link href="/agenda" className="link text-[0.9rem] mr-1 py-1">
          Ver agenda
        </Link>
      </div>
      {shown.length === 0 ? (
        <div className="card p-4 flex items-center gap-3">
          <span className="text-2xl" aria-hidden="true">
            🌤️
          </span>
          <p className="flex-1 text-[0.95rem] text-muted">Nada marcado para hoje.</p>
          {canEdit && (
            <Link href="/agenda/novo" className="btn btn-tinted btn-sm">
              + Compromisso
            </Link>
          )}
        </div>
      ) : (
        <div className="list">
          {shown.map((o) => {
            const past = o.end.getTime() <= now.getTime();
            return (
              <OccurrenceRow
                key={o.key}
                event={o.event}
                start={o.start}
                end={o.end}
                status={attendance.get(o.key)}
                past={past}
                askHowItWent={canEdit && past && tracksAttendance(o.event.type)}
              />
            );
          })}
          {more > 0 && <LinkRow href="/agenda" title={`Mais ${more} ${more === 1 ? "compromisso" : "compromissos"} hoje`} />}
        </div>
      )}
    </section>
  );
}

/** "Como foi?": terapias e consultas que já passaram e ainda não têm presença anotada. */
export function HowDidItGo({ pending, now }: { pending: HomeOccurrence[]; now: Date }) {
  if (pending.length === 0) return null;
  const shown = pending.slice(0, PENDING_ON_HOME);
  const more = pending.length - shown.length;
  return (
    <section aria-labelledby="como-foi-title">
      <h2 id="como-foi-title" className="section-title">
        Como foi?
      </h2>
      <div className="list">
        {shown.map((o) => {
          const day = relativeDayLabel(o.start, now);
          return (
            <div key={o.key} className="row flex-col !items-stretch !gap-3">
              <Link href={`/agenda/${o.event.id}`} className="flex items-center gap-3 min-w-0">
                <TypeAvatar type={o.event.type} />
                <span className="flex-1 min-w-0">
                  <span className="block font-medium truncate">{o.event.title}</span>
                  <span className="block text-[0.8rem] text-muted truncate">
                    {day}
                    {o.event.allDay ? "" : ` · ${formatTime(o.start)}`}
                  </span>
                </span>
              </Link>
              <AttendanceButtons
                eventId={o.event.id}
                occurrenceAt={o.start}
                label={`O que aconteceu em ${o.event.title}, ${day.toLowerCase()}?`}
              />
            </div>
          );
        })}
      </div>
      <p className="section-footer">
        Anotar se aconteceu ajuda a mostrar a frequência nas terapias ao plano de saúde e à escola.
        {more > 0 && (
          <>
            {" "}
            <Link href="/agenda" className="link">
              Mais {more} na agenda
            </Link>
          </>
        )}
      </p>
    </section>
  );
}
