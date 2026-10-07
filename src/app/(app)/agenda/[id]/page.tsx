import Link from "next/link";
import { notFound } from "next/navigation";
import { requireFamily } from "@/lib/access";
import { decryptOpt } from "@/lib/crypto";
import { Card, List, Notice, PageHeader, ProgressBar, Stat } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit } from "@/components/submit-button";
import { AttendanceTag, ChildTag } from "@/components/agenda/occurrence-row";
import { AttendanceButtons, UndoAttendanceButton } from "@/components/agenda/attendance-buttons";
import { deleteEvent, stopRecurrence } from "@/actions/agenda";
import { attendanceCounts, expandOccurrences } from "@/lib/agenda";
import {
  SKIPPED_STATUSES,
  occurrenceKey,
  pendingAttendance,
  presenceRate,
  recurrenceText,
  reminderText,
  seriesPeriodText,
  timeRangeText,
  tracksAttendance,
} from "@/lib/agenda-view";
import { ATTENDANCE, CONTACT_KINDS, EVENT_TYPES, labelOf, optionOf } from "@/lib/constants";
import { addDays, formatDate, formatDuration, formatTime, formatWeekdayShort, parseLocalDate, relativeDayLabel, todayKey } from "@/lib/dates";
import { loadAttendanceHistory, loadFamilyEvent } from "../_lib/data";

export const metadata = { title: "Compromisso" };

const HISTORY_SHOWN = 40;
const PENDING_SHOWN = 10;

function InfoRow({ icon, label, children }: { icon: string; label: string; children: React.ReactNode }) {
  return (
    <div className="row !items-start">
      <span className="avatar !w-8 !h-8 text-base" aria-hidden="true">
        {icon}
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-[0.75rem] text-muted">{label}</div>
        <div className="text-[0.95rem]">{children}</div>
      </div>
    </div>
  );
}

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ salvo?: string; parou?: string }>;
}) {
  const ctx = await requireFamily();
  const { id } = await params;
  const { salvo, parou } = await searchParams;
  const event = await loadFamilyEvent(ctx.family.id, id);
  if (!event) notFound();

  const now = new Date();
  const todayStart = parseLocalDate(todayKey(now));
  const type = optionOf(EVENT_TYPES, event.type);
  const tracks = tracksAttendance(event.type);
  const recurring = event.recurrence !== "NONE";
  const stillRepeating = recurring && (!event.recurrenceUntil || event.recurrenceUntil.getTime() >= todayStart.getTime());
  const canStop = ctx.canEdit && stillRepeating && event.startsAt.getTime() < todayStart.getTime();
  const notes = decryptOpt(event.notes);
  const duration = event.allDay ? null : (event.durationMin ?? 60);

  const history = await loadAttendanceHistory(event);
  const statusByKey = new Map(history.map((h) => [occurrenceKey(event.id, h.occurrenceAt), h.status]));
  const counts = attendanceCounts(history);
  const rate = presenceRate(counts);

  const upcoming = expandOccurrences([event], now, addDays(now, 800)).slice(0, 5);
  const pending =
    ctx.canEdit && tracks
      ? pendingAttendance(expandOccurrences([event], addDays(todayStart, -60), now), new Set(statusByKey.keys()), now)
      : [];
  const showAttendance = tracks || history.length > 0;

  return (
    <>
      <PageHeader
        back="/agenda"
        backLabel="Agenda"
        title={event.title}
        emoji={type?.emoji ?? "📌"}
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>{type?.label ?? "Compromisso"}</span>
            <ChildTag child={event.child} />
          </span>
        }
      />

      <div className="space-y-7">
        {salvo && (
          <Notice tone="pos" title="Pronto, compromisso salvo!">
            <span className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
              <Link href="/agenda" className="link">
                Ver a agenda
              </Link>
              <Link href="/agenda/novo" className="link">
                + Cadastrar outro
              </Link>
            </span>
          </Notice>
        )}

        {parou && (
          <Notice tone="pos" title="Pronto, parou de repetir.">
            As datas de hoje em diante saíram da agenda e do calendário do celular. O histórico de presença ficou
            guardado.{" "}
            {ctx.canEdit && (
              <Link href={`/agenda/novo?copiar=${event.id}`} className="link">
                Criar o novo horário
              </Link>
            )}
          </Notice>
        )}

        <List title="Detalhes">
          <InfoRow icon="🗓️" label="Quando">
            <span className="block">{recurrenceText(event, now)}</span>
            {recurring && <span className="block text-[0.85rem] text-muted">{seriesPeriodText(event)}</span>}
            {duration && <span className="block text-[0.85rem] text-muted">Duração: {formatDuration(duration)}</span>}
          </InfoRow>
          {event.location && (
            <InfoRow icon="📍" label="Local">
              {event.location}
            </InfoRow>
          )}
          {event.contact && (
            <InfoRow icon={optionOf(CONTACT_KINDS, event.contact.kind)?.emoji ?? "👤"} label="Profissional">
              <span className="block">
                {event.contact.name}
                <span className="text-muted"> · {labelOf(CONTACT_KINDS, event.contact.kind, "Contato")}</span>
              </span>
              {event.contact.phone && (
                <a href={`tel:${event.contact.phone.replace(/[^\d+]/g, "")}`} className="link text-[0.9rem]">
                  Ligar: {event.contact.phone}
                </a>
              )}
            </InfoRow>
          )}
          <InfoRow icon="🔔" label="Lembrete no celular">
            {reminderText(event.remindMin)}
          </InfoRow>
          {notes && (
            <InfoRow icon="📝" label="Observações (só a família vê)">
              <span className="whitespace-pre-wrap break-words">{notes}</span>
            </InfoRow>
          )}
        </List>

        {ctx.canEdit && (
          <div className="grid grid-cols-2 gap-2">
            <Link href={`/agenda/${event.id}/editar`} className="btn btn-secondary">
              <Icon name="pencil" size={18} /> Editar
            </Link>
            <Link href={`/agenda/novo?copiar=${event.id}`} className="btn btn-secondary">
              <Icon name="plusCircle" size={18} /> Duplicar
            </Link>
          </div>
        )}

        <List
          title={recurring ? "Próximas datas" : "Data"}
          footer={
            ctx.canEdit && upcoming.length > 0
              ? "Vai faltar ou mudou o horário só desta vez? Abra a data e marque como cancelada ou remarcada — ela sai do calendário do celular."
              : undefined
          }
        >
          {upcoming.length === 0 ? (
            <div className="row text-muted text-[0.95rem]">
              {recurring
                ? event.recurrenceUntil
                  ? `Parou de se repetir em ${formatDate(event.recurrenceUntil)}.`
                  : "Sem próximas datas."
                : `Já passou (${formatDate(event.startsAt)}${event.allDay ? "" : `, ${formatTime(event.startsAt)}`}).`}
            </div>
          ) : (
            upcoming.map((o) => {
              const status = statusByKey.get(o.key);
              const line = (
                <>
                  <span className="flex-1 min-w-0">
                    <span className={`block font-medium ${status ? "line-through text-muted" : ""}`}>
                      {relativeDayLabel(o.start, now)}
                      {relativeDayLabel(o.start, now) !== formatWeekdayShort(o.start) && (
                        <span className="text-muted font-normal"> · {formatWeekdayShort(o.start)}</span>
                      )}
                    </span>
                    <span className="block text-[0.8rem] text-muted num">{timeRangeText(o.start, o.end, event.allDay)}</span>
                  </span>
                  {status && <AttendanceTag status={status} />}
                </>
              );
              if (!ctx.canEdit) {
                return (
                  <div key={o.key} className="row">
                    {line}
                  </div>
                );
              }
              return (
                <details key={o.key} className="row !block">
                  <summary className="flex items-center gap-3 min-h-[44px]">
                    {line}
                    <Icon name="chevronDown" size={16} stroke={2.2} className="chev rotate-when-open" />
                  </summary>
                  <div className="pt-2 pb-1 space-y-2">
                    {status ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[0.85rem] text-muted">
                          Marcada como {labelOf(ATTENDANCE, status).toLowerCase()}. Não aparece no calendário do celular.
                        </span>
                        <UndoAttendanceButton eventId={event.id} occurrenceAt={o.start} />
                      </div>
                    ) : (
                      <AttendanceButtons
                        eventId={event.id}
                        occurrenceAt={o.start}
                        only={SKIPPED_STATUSES}
                        label={`Mudança na data de ${formatWeekdayShort(o.start)}`}
                      />
                    )}
                  </div>
                </details>
              );
            })
          )}
        </List>

        {showAttendance && (
          <section aria-labelledby="presenca" className="space-y-3">
            <h2 id="presenca" className="section-title">
              Presença
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Stat label="✅ Aconteceram" value={counts.REALIZADA} tone="pos" />
              <Stat label="❌ Faltas" value={counts.FALTA} tone={counts.FALTA > 0 ? "warn" : undefined} />
              <Stat label="🚫 Canceladas" value={counts.CANCELADA} />
              <Stat label="🔁 Remarcadas" value={counts.REMARCADA} />
            </div>
            <Card>
              {rate === null ? (
                <p className="text-[0.95rem] text-muted">
                  Ainda não há presença anotada. Depois de cada data, responda “Como foi?” — assim você tem a frequência
                  pronta para mostrar ao plano de saúde ou à escola.
                </p>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium">Presença</span>
                    <span className="num text-2xl font-bold">{rate}%</span>
                  </div>
                  <ProgressBar pct={rate} color="var(--pos)" />
                  <p className="text-[0.8rem] text-muted">
                    {counts.REALIZADA} de {counts.REALIZADA + counts.FALTA} datas aconteceram. Canceladas e remarcadas não
                    contam como falta.
                  </p>
                </div>
              )}
            </Card>

            {pending.length > 0 && (
              <List title="Falta anotar" footer={pending.length > PENDING_SHOWN ? `E mais ${pending.length - PENDING_SHOWN} dos últimos 60 dias.` : undefined}>
                {pending.slice(0, PENDING_SHOWN).map((o) => (
                  <div key={o.key} className="row flex-col !items-stretch !gap-2">
                    <span className="font-medium">
                      {relativeDayLabel(o.start, now)}
                      {!event.allDay && <span className="text-muted font-normal"> · {formatTime(o.start)}</span>}
                    </span>
                    <AttendanceButtons eventId={event.id} occurrenceAt={o.start} label={`O que aconteceu em ${formatWeekdayShort(o.start)}${event.allDay ? "" : ` às ${formatTime(o.start)}`}?`} />
                  </div>
                ))}
              </List>
            )}

            {history.length > 0 && (
              <List
                title="Histórico"
                footer={history.length > HISTORY_SHOWN ? `Mostrando as ${HISTORY_SHOWN} datas mais recentes de ${history.length}.` : undefined}
              >
                {history.slice(0, HISTORY_SHOWN).map((h) => (
                  <div key={h.occurrenceAt.toISOString()} className="row">
                    <span className="flex-1 min-w-0">
                      <span className="block">{formatWeekdayShort(h.occurrenceAt)}</span>
                      <span className="block text-[0.8rem] text-muted num">
                        {formatDate(h.occurrenceAt)}
                        {!event.allDay && ` · ${formatTime(h.occurrenceAt)}`}
                      </span>
                    </span>
                    <AttendanceTag status={h.status} />
                    {ctx.canEdit && <UndoAttendanceButton eventId={event.id} occurrenceAt={h.occurrenceAt} />}
                  </div>
                ))}
              </List>
            )}
          </section>
        )}

        {ctx.canEdit && (
          <section aria-labelledby="gerenciar" className="space-y-3">
            <h2 id="gerenciar" className="section-title">
              Gerenciar
            </h2>
            {canStop && (
              <Card>
                <p className="text-[0.9rem] text-muted mb-3">
                  A terapia acabou ou mudou de dia? Pare de repetir: as datas de hoje em diante saem da agenda e o histórico
                  de presença fica guardado. Se mudou de dia ou horário, depois é só criar um novo compromisso (dá para usar
                  “Duplicar”).
                </p>
                <ActionForm action={stopRecurrence} className="space-y-2">
                  <input type="hidden" name="id" value={event.id} />
                  <ConfirmSubmit
                    className="btn btn-secondary w-full"
                    message="Parar de repetir a partir de hoje? As próximas datas saem da agenda e do celular."
                  >
                    <Icon name="repeat" size={18} /> Parar de repetir a partir de hoje
                  </ConfirmSubmit>
                </ActionForm>
              </Card>
            )}
            <ActionForm action={deleteEvent} className="space-y-2">
              <input type="hidden" name="id" value={event.id} />
              <ConfirmSubmit
                className="btn btn-danger w-full"
                message={
                  recurring
                    ? "Excluir este compromisso e TODAS as datas dele? Ele sai da agenda, do histórico de presença e do calendário do celular."
                    : "Excluir este compromisso? Ele sai da agenda e do calendário do celular."
                }
              >
                <Icon name="trash" size={18} /> Excluir compromisso
              </ConfirmSubmit>
            </ActionForm>
          </section>
        )}
      </div>
    </>
  );
}
