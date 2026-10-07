import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireActiveChild } from "@/lib/access";
import { decryptOpt } from "@/lib/crypto";
import { LOG_TYPES } from "@/lib/constants";
import { addDays, formatTime, parseLocalDate, relativeDayLabel, toLocalDateInput } from "@/lib/dates";
import {
  QUICK_TYPES,
  TIMELINE_DAYS,
  childCallName,
  groupByLocalDay,
  logTypeOption,
  moodOption,
  one,
  parseAntesParam,
  parseTipoParam,
  savedMessage,
  shortDayLabel,
  summarizeLog,
  timelineWindowStart,
} from "@/lib/diary";
import { authorLabels, byLine } from "@/lib/diary-data";
import { EmptyState, LinkRow, List, Notice, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { QuickMood } from "@/components/diario/quick-mood";
import { TimelineDay, type TimelineEntry } from "@/components/diario/timeline";

export const metadata = { title: "Diário" };

/** Limite de segurança de registros por página (a janela é de 14 dias). */
const PAGE_CAP = 400;
const NOTE_TYPES = new Set(["CONQUISTA", "NOTA", "SAUDE"]);

type SP = { tipo?: string | string[]; antes?: string | string[]; salvo?: string | string[]; erro?: string | string[]; excluido?: string | string[] };

export default async function DiaryPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { ctx, child } = await requireActiveChild();
  const sp = await searchParams;
  const tipo = parseTipoParam(sp.tipo);
  const antes = parseAntesParam(sp.antes);
  const salvoRaw = one(sp.salvo);
  const salvo = salvoRaw && /^[A-Za-z0-9_-]{1,40}$/.test(salvoRaw) ? salvoRaw : undefined;
  const erro = one(sp.erro);
  const excluido = one(sp.excluido) === "1";
  const name = childCallName(child);
  const now = new Date();

  const where: Prisma.LogEntryWhereInput = { childId: child.id, ...(tipo ? { type: tipo } : {}) };
  const upper = antes ? parseLocalDate(antes) : null;

  const [latest, lastMood, saved] = await Promise.all([
    prisma.logEntry.findFirst({
      where: { ...where, ...(upper ? { occurredAt: { lt: upper } } : {}) },
      orderBy: { occurredAt: "desc" },
      select: { occurredAt: true },
    }),
    prisma.logEntry.findFirst({
      where: { childId: child.id, type: "HUMOR", mood: { not: null } },
      orderBy: { occurredAt: "desc" },
      select: { mood: true, occurredAt: true },
    }),
    salvo
      ? prisma.logEntry.findFirst({ where: { id: salvo, childId: child.id }, select: { id: true, type: true } })
      : Promise.resolve(null),
  ]);

  let entries: TimelineEntry[] = [];
  let olderAntes: string | null = null;
  if (latest) {
    const windowStart = timelineWindowStart(latest.occurredAt, TIMELINE_DAYS);
    const rows = await prisma.logEntry.findMany({
      where: { ...where, occurredAt: { gte: windowStart, ...(upper ? { lt: upper } : {}) } },
      orderBy: { occurredAt: "desc" },
      take: PAGE_CAP,
      select: {
        id: true,
        type: true,
        occurredAt: true,
        authorId: true,
        mood: true,
        intensity: true,
        durationMin: true,
        triggers: true,
        location: true,
        sleepStart: true,
        sleepEnd: true,
        wakings: true,
        sleepQuality: true,
        foodStatus: true,
        foods: true,
        healthTags: true,
        note: true,
      },
    });
    let shown = rows;
    if (rows.length === PAGE_CAP) {
      // Muitos registros: o último dia pode ter vindo pela metade; ele abre a próxima página.
      const partialDay = toLocalDateInput(rows[rows.length - 1].occurredAt);
      const complete = rows.filter((r) => toLocalDateInput(r.occurredAt) !== partialDay);
      if (complete.length > 0) {
        shown = complete;
        olderAntes = toLocalDateInput(addDays(parseLocalDate(partialDay), 1));
      } else {
        olderAntes = partialDay;
      }
    } else {
      const older = await prisma.logEntry.findFirst({
        where: { ...where, occurredAt: { lt: windowStart } },
        select: { id: true },
      });
      if (older) olderAntes = toLocalDateInput(windowStart);
    }
    const authors = await authorLabels(ctx, shown.map((r) => r.authorId));
    entries = shown.map((r) => ({
      id: r.id,
      type: r.type,
      occurredAt: r.occurredAt,
      summary: summarizeLog({ ...r, note: NOTE_TYPES.has(r.type) ? decryptOpt(r.note) : null }),
      author: byLine(authors, r.authorId),
    }));
  }
  const days = groupByLocalDay(entries);
  const filterHref = (t?: string) => (t ? `/diario?tipo=${t}` : "/diario");
  const tipoOption = tipo ? logTypeOption(tipo) : null;
  const lastMoodOpt = moodOption(lastMood?.mood);

  return (
    <>
      <PageHeader
        title="Diário"
        subtitle={`O dia a dia de ${name}: humor, crises, sono, comida e conquistas.`}
        action={
          ctx.canEdit ? (
            <Link href="/diario/novo" className="btn btn-tinted btn-icon" aria-label="Novo registro">
              <Icon name="plus" size={22} stroke={2} />
            </Link>
          ) : undefined
        }
      />

      <div className="space-y-7">
        {saved && (
          <Notice tone="pos" className="toast">
            <p>{savedMessage(saved.type)}</p>
            <Link href={`/diario/${saved.id}`} className="link text-[0.85rem]">
              Ver o registro
            </Link>
          </Notice>
        )}
        {excluido && (
          <Notice tone="info" className="toast">
            Registro excluído.
          </Notice>
        )}
        {erro && (
          <Notice tone="warn">
            {erro === "permissao"
              ? "Você não tem permissão para registrar nesta família. Peça para a pessoa responsável pela família mudar o seu acesso."
              : "Não foi possível concluir agora. Tente de novo em instantes."}
          </Notice>
        )}

        {ctx.canEdit && (
          <div>
            <QuickMood childId={child.id} childName={name} />
            {lastMood && lastMoodOpt && (
              <p className="text-[0.8rem] text-muted mt-1 ml-1">
                Último humor: <span aria-hidden="true">{lastMoodOpt.emoji}</span> {lastMoodOpt.label} ·{" "}
                {relativeDayLabel(lastMood.occurredAt, now).toLowerCase()} às {formatTime(lastMood.occurredAt)}
              </p>
            )}
          </div>
        )}

        {ctx.canEdit && (
          <section aria-labelledby="registrar-title">
            <h2 id="registrar-title" className="section-title">
              Registrar
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {QUICK_TYPES.map((t) => {
                const o = logTypeOption(t);
                return (
                  <Link key={t} href={`/diario/novo?tipo=${t}`} className="tile">
                    <span className="emoji" aria-hidden="true">
                      {o.emoji}
                    </span>
                    <span className="text-[0.9rem] leading-tight">{o.label}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        <List title="Entender e celebrar">
          <LinkRow href="/padroes" emoji="📊" title="Padrões" subtitle="O que os registros mostram: gatilhos, sono, humor" />
          <LinkRow href="/diario/conquistas" emoji="⭐" title="Conquistas e marcos" subtitle={`Cada passo de ${name}`} />
          <LinkRow href="/diario/alimentos" emoji="🥦" title="Seletividade alimentar" subtitle="Aceita, experimentando e recusa" />
        </List>

        <section aria-labelledby="linha-title" className="space-y-4">
          <div>
            <h2 id="linha-title" className="section-title">
              Linha do tempo
            </h2>
            <nav aria-label="Filtrar por tipo" className="-mx-4 px-4 overflow-x-auto">
              <div className="flex gap-2 pb-1 w-max">
                <Link
                  href={filterHref()}
                  className={`btn ${!tipo ? "btn-tinted" : "btn-secondary"}`}
                  aria-current={!tipo ? "page" : undefined}
                >
                  Todos
                </Link>
                {LOG_TYPES.map((t) => (
                  <Link
                    key={t.value}
                    href={filterHref(t.value)}
                    className={`btn ${tipo === t.value ? "btn-tinted" : "btn-secondary"}`}
                    aria-current={tipo === t.value ? "page" : undefined}
                  >
                    <span aria-hidden="true">{t.emoji}</span> {t.label}
                  </Link>
                ))}
              </div>
            </nav>
          </div>

          {antes && days.length > 0 && (
            <p className="text-[0.85rem] text-muted ml-1">
              De {shortDayLabel(days[days.length - 1].day)} a {shortDayLabel(days[0].day)} ·{" "}
              <Link href={tipo ? filterHref(tipo) : "/diario"} className="link">
                voltar aos mais recentes
              </Link>
            </p>
          )}

          {days.length === 0 ? (
            <div className="card">
              {tipo && tipoOption ? (
                <EmptyState
                  emoji={tipoOption.emoji}
                  action={
                    ctx.canEdit ? (
                      <Link href={`/diario/novo?tipo=${tipo}`} className="btn">
                        Registrar {tipoOption.label.toLowerCase()}
                      </Link>
                    ) : (
                      <Link href="/diario" className="btn btn-secondary">
                        Ver todos os registros
                      </Link>
                    )
                  }
                >
                  {antes
                    ? `Nenhum registro de ${tipoOption.label.toLowerCase()} antes desta data.`
                    : `Ainda não há registros de ${tipoOption.label.toLowerCase()}.`}
                </EmptyState>
              ) : (
                <EmptyState
                  emoji="📔"
                  action={
                    ctx.canEdit && !antes ? (
                      <Link href="/diario/novo" className="btn">
                        Fazer o primeiro registro
                      </Link>
                    ) : undefined
                  }
                >
                  {antes
                    ? "Não há registros antes desta data."
                    : ctx.canEdit
                      ? `O diário guarda o dia a dia de ${name}. Registrar um pouquinho por dia (um rostinho de humor já vale) ajuda você e a equipe a enxergar padrões: o que provoca crises, como o sono influencia, o que acalma.`
                      : `Ainda não há registros no diário de ${name}. Quando a família registrar, eles aparecem aqui.`}
                </EmptyState>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {days.map((d) => (
                <TimelineDay key={d.day} date={d.date} items={d.items} highlightId={saved?.id} now={now} />
              ))}
            </div>
          )}

          {olderAntes && (
            <Link
              href={`/diario?${tipo ? `tipo=${tipo}&` : ""}antes=${olderAntes}`}
              className="btn btn-secondary w-full"
            >
              Ver dias anteriores
            </Link>
          )}
        </section>
      </div>
    </>
  );
}
