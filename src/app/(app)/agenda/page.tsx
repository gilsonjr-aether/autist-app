import Link from "next/link";
import { getChildren, requireActiveChild } from "@/lib/access";
import { Card, EmptyState, LinkRow, List, Notice, PageHeader } from "@/components/ui";
import { Icon, RowIcon } from "@/components/icons";
import { OccurrenceRow, TypeAvatar, ChildTag } from "@/components/agenda/occurrence-row";
import { AttendanceButtons } from "@/components/agenda/attendance-buttons";
import { expandOccurrences, groupByDay } from "@/lib/agenda";
import {
  AGENDA_WINDOW_DAYS,
  pendingAttendance,
  recurrenceText,
  resolveStartKey,
  shiftKey,
  tracksAttendance,
  windowRange,
} from "@/lib/agenda-view";
import { addDays, formatDayMonth, formatTime, formatWeekdayShort, parseLocalDate, relativeDayLabel, todayKey } from "@/lib/dates";
import {
  countFamilyEvents,
  loadActiveSeries,
  loadAttendanceMap,
  loadEventsInRange,
  type ChildScope,
} from "./_lib/data";

export const metadata = { title: "Agenda" };

const PENDING_SHOWN = 8;

type SearchParams = Promise<{ inicio?: string | string[]; ver?: string | string[]; excluido?: string | string[] }>;

function agendaHref(inicio: string | null, all: boolean): string {
  const q = new URLSearchParams();
  if (inicio) q.set("inicio", inicio);
  if (all) q.set("ver", "todas");
  const s = q.toString();
  return s ? `/agenda?${s}` : "/agenda";
}

export default async function AgendaPage({ searchParams }: { searchParams: SearchParams }) {
  const { ctx, child } = await requireActiveChild();
  const sp = await searchParams;
  const now = new Date();
  const today = todayKey(now);
  const startKey = resolveStartKey(sp.inicio, today);
  const children = await getChildren(ctx.family.id);
  const showAll = sp.ver === "todas" && children.length > 1;
  const scope: ChildScope = showAll ? "all" : { childId: child.id };
  const childName = child.nickname || child.name.split(" ")[0];

  // Janela da lista + últimos 14 dias para o "Como foi?"
  const { from, to } = windowRange(startKey);
  const todayStart = parseLocalDate(today);
  const pastFrom = addDays(todayStart, -AGENDA_WINDOW_DAYS);
  const loadFrom = new Date(Math.min(from.getTime(), pastFrom.getTime()));
  const loadTo = new Date(Math.max(to.getTime(), now.getTime()));

  const [events, series, total] = await Promise.all([
    loadEventsInRange(ctx.family.id, scope, loadFrom, loadTo),
    loadActiveSeries(ctx.family.id, scope, todayStart),
    countFamilyEvents(ctx.family.id),
  ]);
  const attendance = await loadAttendanceMap(
    events.map((e) => e.id),
    loadFrom,
    loadTo
  );

  const days = groupByDay(expandOccurrences(events, from, to));
  const pending = ctx.canEdit
    ? pendingAttendance(
        expandOccurrences(
          events.filter((e) => tracksAttendance(e.type)),
          pastFrom,
          now
        ),
        new Set(attendance.keys()),
        now
      )
    : [];

  const prevKey = shiftKey(startKey, -AGENDA_WINDOW_DAYS);
  const nextKey = shiftKey(startKey, AGENDA_WINDOW_DAYS);
  const rangeLabel = `${formatDayMonth(from)} a ${formatDayMonth(addDays(to, -1))}`;
  const newHref = startKey !== today ? `/agenda/novo?data=${startKey}` : "/agenda/novo";

  return (
    <>
      <PageHeader
        title="Agenda"
        subtitle={showAll ? "Compromissos de todas as crianças e da família." : `Compromissos de ${childName} e da família.`}
        action={
          ctx.canEdit ? (
            <Link href={newHref} className="btn">
              <Icon name="plus" size={18} stroke={2.2} /> Novo compromisso
            </Link>
          ) : undefined
        }
      />

      <div className="space-y-7">
        {sp.excluido && (
          <Notice tone="pos" title="Compromisso excluído.">
            Ele saiu da agenda e vai sumir do calendário do celular na próxima atualização.
          </Notice>
        )}

        {children.length > 1 && (
          <nav className="segmented" aria-label="Quais crianças mostrar">
            <Link href={agendaHref(startKey === today ? null : startKey, false)} className={showAll ? "" : "active"} aria-current={showAll ? undefined : "page"}>
              Só {childName}
            </Link>
            <Link href={agendaHref(startKey === today ? null : startKey, true)} className={showAll ? "active" : ""} aria-current={showAll ? "page" : undefined}>
              Todas as crianças
            </Link>
          </nav>
        )}

        {total === 0 ? (
          <Card>
            <EmptyState
              emoji="🗓️"
              action={
                ctx.canEdit ? (
                  <Link href="/agenda/novo" className="btn btn-lg">
                    + Cadastrar o primeiro compromisso
                  </Link>
                ) : undefined
              }
            >
              Aqui ficam as terapias, consultas, a escola e os outros compromissos — tudo num lugar só, com lembrete no
              celular.
              {!ctx.canEdit && " Quando alguém da família cadastrar, aparece aqui."}
            </EmptyState>
          </Card>
        ) : (
          <>
            {pending.length > 0 && (
              <section aria-labelledby="como-foi">
                <h2 id="como-foi" className="section-title">
                  Como foi?
                </h2>
                <div className="list">
                  {pending.slice(0, PENDING_SHOWN).map((o) => (
                    <div key={o.key} className="row flex-col !items-stretch !gap-3">
                      <Link href={`/agenda/${o.event.id}`} className="flex items-center gap-3 min-w-0">
                        <TypeAvatar type={o.event.type} />
                        <span className="flex-1 min-w-0">
                          <span className="block font-medium truncate">{o.event.title}</span>
                          <span className="block text-[0.8rem] text-muted truncate">
                            {relativeDayLabel(o.start, now)}
                            {o.event.allDay ? "" : ` · ${formatTime(o.start)}`}
                          </span>
                        </span>
                        <ChildTag child={o.event.child} />
                      </Link>
                      <AttendanceButtons eventId={o.event.id} occurrenceAt={o.start} label={`O que aconteceu em ${o.event.title}, ${relativeDayLabel(o.start, now)}?`} />
                    </div>
                  ))}
                </div>
                <p className="section-footer">
                  Anotar se aconteceu ajuda a mostrar ao plano de saúde e à escola a frequência nas terapias.
                  {pending.length > PENDING_SHOWN &&
                    ` Há mais ${pending.length - PENDING_SHOWN} ${pending.length - PENDING_SHOWN === 1 ? "data" : "datas"} para anotar — elas aparecem aqui conforme você responde.`}
                </p>
              </section>
            )}

            <section aria-labelledby="periodo" className="space-y-4">
              <h2 id="periodo" className="sr-only">
                Compromissos de {rangeLabel}
              </h2>
              <div className="flex items-center justify-between gap-2">
                <Link href={agendaHref(prevKey, showAll)} className="btn btn-ghost !px-3" aria-label="Ver 2 semanas antes">
                  ← 2 semanas
                </Link>
                <span className="text-[0.85rem] text-muted text-center num">{rangeLabel}</span>
                <Link href={agendaHref(nextKey, showAll)} className="btn btn-ghost !px-3" aria-label="Ver 2 semanas depois">
                  2 semanas →
                </Link>
              </div>
              {startKey !== today && (
                <p className="text-center -mt-1">
                  <Link href={agendaHref(null, showAll)} className="link text-[0.9rem]">
                    Voltar para hoje
                  </Link>
                </p>
              )}

              {days.length === 0 ? (
                <Card>
                  <EmptyState
                    emoji="🌤️"
                    action={
                      ctx.canEdit ? (
                        <Link href={newHref} className="btn btn-tinted">
                          + Novo compromisso
                        </Link>
                      ) : undefined
                    }
                  >
                    Nada marcado de {rangeLabel}. Aproveitem!
                  </EmptyState>
                </Card>
              ) : (
                days.map((d) => {
                  const label = relativeDayLabel(d.items[0].start, now);
                  return (
                    <List key={d.day} title={["Hoje", "Amanhã", "Ontem"].includes(label) ? `${label} · ${formatWeekdayShort(d.items[0].start)}` : label}>
                      {d.items.map((o) => {
                        const status = attendance.get(o.key);
                        const past = o.end.getTime() <= now.getTime();
                        return (
                          <OccurrenceRow
                            key={o.key}
                            event={o.event}
                            start={o.start}
                            end={o.end}
                            status={status}
                            past={past}
                            askHowItWent={ctx.canEdit && past && tracksAttendance(o.event.type)}
                          />
                        );
                      })}
                    </List>
                  );
                })
              )}
            </section>

            {series.length > 0 && (
              <List title="Compromissos que se repetem" footer="Toque para ver o histórico de presença, editar ou parar de repetir.">
                {series.map((s) => (
                  <Link key={s.id} href={`/agenda/${s.id}`} className="row">
                    <TypeAvatar type={s.type} />
                    <span className="flex-1 min-w-0">
                      <span className="block font-medium truncate">{s.title}</span>
                      <span className="block text-[0.8rem] text-muted truncate">{recurrenceText(s, now)}</span>
                    </span>
                    <ChildTag child={s.child} />
                    <Icon name="chevronRight" size={16} stroke={2.2} className="chev" />
                  </Link>
                ))}
              </List>
            )}
          </>
        )}

        {/* Assinar a agenda é só para quem cuida da família (a tela bloqueia VIEWER). */}
        {ctx.canEdit && (
          <List>
            <LinkRow
              href="/agenda/assinar"
              icon={<RowIcon name="phone" color="#2e7d9b" />}
              title="Receber lembretes no celular"
              subtitle="Assine a agenda no iPhone ou no Google Agenda"
            />
          </List>
        )}
      </div>
    </>
  );
}
