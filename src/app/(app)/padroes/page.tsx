import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireActiveChild } from "@/lib/access";
import { SLEEP_QUALITY, labelOf } from "@/lib/constants";
import { addDays, formatDate } from "@/lib/dates";
import { DAY_PERIODS, computePatterns, lastDaysRange, type Ranked } from "@/lib/patterns";
import {
  PATTERN_PERIODS,
  childCallName,
  formatDecimal,
  formatHours,
  moodOption,
  parseDiasParam,
  plural,
  shortDayLabel,
} from "@/lib/diary";
import { Card, EmptyState, HealthDisclaimer, Notice, PageHeader, ProgressBar, Stat } from "@/components/ui";
import { Icon } from "@/components/icons";
import { BarList, ColumnChart, type BarItem } from "@/components/diario/charts";

export const metadata = { title: "Padrões" };

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const WEEKDAY_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const WEEKDAY_LONG = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

const pct = (x: number) => `${Math.round(x * 100)}%`;

function rankedItems(list: Ranked[], ofWhat: string): BarItem[] {
  return list.map((r) => ({ key: r.value, label: r.label, emoji: r.emoji, value: r.count, detail: `${pct(r.pct)} ${ofWhat}` }));
}

function Section({ title, children, footer }: { title: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <Card title={title} footer={footer}>
      {children}
    </Card>
  );
}

export default async function PatternsPage({ searchParams }: { searchParams: Promise<{ dias?: string | string[] }> }) {
  const { ctx, child } = await requireActiveChild();
  const { dias: diasRaw } = await searchParams;
  const dias = parseDiasParam(diasRaw);
  const name = childCallName(child);
  const { from, to } = lastDaysRange(dias);

  const [logs, milestones] = await Promise.all([
    prisma.logEntry.findMany({
      where: { childId: child.id, occurredAt: { gte: from, lt: to } },
      select: {
        type: true,
        occurredAt: true,
        mood: true,
        intensity: true,
        durationMin: true,
        triggers: true,
        helped: true,
        location: true,
        sleepStart: true,
        sleepEnd: true,
        wakings: true,
        sleepQuality: true,
        foodStatus: true,
        healthTags: true,
      },
      orderBy: { occurredAt: "asc" },
      take: 10000,
    }),
    prisma.milestone.count({ where: { childId: child.id, achievedAt: { gte: from, lt: to } } }),
  ]);

  const p = computePatterns(logs, from, to);
  const t = p.totals;
  const lastDay = addDays(to, -1);
  const mood = t.moodAvg !== null ? moodOption(Math.round(t.moodAvg)) : undefined;
  const { afterBad, afterGood } = p.sleepVsCrises;
  const showSleepVsCrises = afterBad.nights + afterGood.nights > 0 && t.sleepNights > 0;

  const periodPicker = (
    <nav className="segmented" aria-label="Período">
      {PATTERN_PERIODS.map((n) => (
        <Link
          key={n}
          href={`/padroes?dias=${n}`}
          className={n === dias ? "active" : undefined}
          aria-current={n === dias ? "page" : undefined}
        >
          {n} dias
        </Link>
      ))}
    </nav>
  );

  return (
    <>
      <PageHeader
        title="Padrões"
        emoji="📊"
        back="/diario"
        backLabel="Diário"
        subtitle={`O que os registros de ${name} mostram.`}
      />

      <div className="space-y-6">
        <div className="space-y-2">
          {periodPicker}
          <p className="text-[0.82rem] text-muted text-center">
            De {formatDate(from)} a {formatDate(lastDay)} · {plural(t.logs, "registro", "registros")}
          </p>
        </div>

        {t.logs === 0 ? (
          <div className="card">
            <EmptyState
              emoji="🔎"
              action={
                ctx.canEdit ? (
                  <Link href="/diario" className="btn">
                    Ir para o diário
                  </Link>
                ) : undefined
              }
            >
              Ainda não há registros nos últimos {dias} dias. Os padrões aparecem aqui conforme a família registra humor,
              crises, sono e alimentação no diário. Poucos toques por dia já bastam.
            </EmptyState>
          </div>
        ) : (
          <>
            {p.insights.length > 0 && (
              <section aria-labelledby="insights-title">
                <h2 id="insights-title" className="section-title">
                  O que chama atenção
                </h2>
                <div className="notice space-y-2.5" style={{ padding: "1rem 1.1rem" }}>
                  {p.insights.map((s) => (
                    <p key={s} className="flex gap-2 text-[0.95rem] leading-snug">
                      <span aria-hidden="true">💡</span>
                      <span>{s}</span>
                    </p>
                  ))}
                </div>
              </section>
            )}

            <section aria-label="Números do período" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <Stat
                label="Crises"
                value={t.crises}
                sub={t.avgCrisisMinutes !== null ? `duração média ${formatHours(t.avgCrisisMinutes / 60)}` : undefined}
              />
              <Stat label="Crises fortes" value={t.crisesStrong} tone={t.crisesStrong > 0 ? "warn" : undefined} sub="intensidade forte" />
              <Stat
                label="Humor médio"
                value={
                  t.moodAvg !== null ? (
                    <>
                      <span aria-hidden="true">{mood?.emoji} </span>
                      {formatDecimal(t.moodAvg)}
                    </>
                  ) : (
                    "—"
                  )
                }
                sub={t.moodCount ? `${mood?.label ?? ""} · ${plural(t.moodCount, "registro", "registros")}` : "sem registros"}
              />
              <Stat
                label="Sono médio"
                value={t.sleepAvgHours !== null ? formatHours(t.sleepAvgHours) : "—"}
                sub={t.sleepNights ? plural(t.sleepNights, "noite registrada", "noites registradas") : "sem registros"}
              />
              <Stat
                label="Recusas alimentares"
                value={t.foodRefusals}
                sub={t.foodLogs ? `em ${plural(t.foodLogs, "refeição", "refeições")}` : "sem registros"}
              />
              <Stat
                label="Conquistas"
                value={t.achievements}
                tone={t.achievements > 0 ? "pos" : undefined}
                sub={milestones ? `+ ${plural(milestones, "marco", "marcos")}` : undefined}
              />
            </section>

            {t.crises === 0 ? (
              <Notice tone="pos">Nenhuma crise registrada nestes {dias} dias. 💙</Notice>
            ) : (
              <>
                {dias === 7 ? (
                  <Section title="Crises por dia">
                    <ColumnChart
                      caption="Crises por dia"
                      valueHeader="Crises"
                      data={p.crisesByDay.map((d) => ({
                        key: d.day,
                        label: shortDayLabel(d.day),
                        value: d.count,
                        title: `${shortDayLabel(d.day)}: ${plural(d.count, "crise", "crises")}`,
                      }))}
                    />
                  </Section>
                ) : (
                  <Section
                    title="Crises por semana"
                    footer={
                      t.crises >= 2
                        ? `Primeira metade do período: ${p.trend.firstHalf} · segunda metade: ${p.trend.secondHalf}.`
                        : undefined
                    }
                  >
                    <ColumnChart
                      caption="Crises por semana (a partir de segunda-feira)"
                      valueHeader="Crises"
                      data={p.crisesByWeek.map((w) => ({
                        key: w.weekStart,
                        label: shortDayLabel(w.weekStart),
                        value: w.count,
                        title: `Semana de ${shortDayLabel(w.weekStart)}: ${plural(w.count, "crise", "crises")}`,
                      }))}
                    />
                  </Section>
                )}

                <Section title="Em que hora do dia">
                  <BarList
                    caption="Crises por período do dia"
                    items={DAY_PERIODS.map((dp) => ({
                      key: dp.value,
                      label: `${dp.label} (${dp.range})`,
                      value: p.crisesByPeriod[dp.value],
                      detail: pct(p.crisesByPeriod[dp.value] / t.crises),
                    }))}
                  />
                </Section>

                <Section title="Em que dia da semana">
                  <ColumnChart
                    caption="Crises por dia da semana"
                    valueHeader="Crises"
                    height={96}
                    data={WEEK_ORDER.map((i) => ({
                      key: String(i),
                      label: WEEKDAY_SHORT[i],
                      value: p.crisesByWeekday[i],
                      title: `${WEEKDAY_LONG[i]}: ${plural(p.crisesByWeekday[i], "crise", "crises")}`,
                    }))}
                  />
                </Section>

                <Section title="O que veio antes (gatilhos)" footer="Uma crise pode ter mais de um gatilho marcado.">
                  {p.topTriggers.length ? (
                    <BarList caption="Gatilhos mais registrados" items={rankedItems(p.topTriggers, "das crises")} />
                  ) : (
                    <p className="text-[0.9rem] text-muted">Nenhum gatilho marcado nas crises deste período.</p>
                  )}
                </Section>

                <Section title="O que mais ajudou">
                  {p.topHelped.length ? (
                    <BarList caption="O que mais ajudou a acalmar" items={rankedItems(p.topHelped, "das crises")} />
                  ) : (
                    <p className="text-[0.9rem] text-muted">Nada marcado em “o que ajudou” neste período.</p>
                  )}
                </Section>

                {p.topLocations.length > 0 && (
                  <Section title="Onde aconteceram">
                    <BarList caption="Locais das crises" items={rankedItems(p.topLocations, "das crises")} />
                  </Section>
                )}
              </>
            )}

            {p.sleepByNight.length > 0 && (
              <Section
                title="Sono por noite"
                footer={
                  [
                    t.sleepAvgHours !== null ? `Média: ${formatHours(t.sleepAvgHours)}` : null,
                    t.sleepBadNights ? plural(t.sleepBadNights, "noite ruim", "noites ruins") : null,
                    t.avgWakings !== null
                      ? `${formatDecimal(t.avgWakings)} ${t.avgWakings === 1 ? "despertar" : "despertares"} por noite, em média`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || undefined
                }
              >
                <ColumnChart
                  caption="Horas de sono por noite (dia em que acordou)"
                  valueHeader="Horas"
                  formatValue={formatHours}
                  data={p.sleepByNight.map((s, i) => ({
                    key: `${s.day}-${i}`,
                    label: shortDayLabel(s.day),
                    value: s.hours,
                    title: `${shortDayLabel(s.day)}: ${formatHours(s.hours)}${
                      s.quality ? ` · noite ${labelOf(SLEEP_QUALITY, String(s.quality)).toLowerCase()}` : ""
                    }`,
                  }))}
                />
              </Section>
            )}

            {showSleepVsCrises && (
              <Section
                title="Sono e crises"
                footer="Compara se houve crise no dia em que a criança acordou depois de uma noite ruim ou boa. Com poucas noites registradas, a comparação ainda diz pouco."
              >
                <ul className="space-y-4">
                  {[
                    { key: "bad", emoji: "😫", label: "Depois de noites ruins", g: afterBad },
                    { key: "good", emoji: "😴", label: "Depois de noites boas", g: afterGood },
                  ].map(({ key, emoji, label, g }) => (
                    <li key={key}>
                      <div className="flex items-baseline justify-between gap-3 mb-1">
                        <span className="text-[0.9rem]">
                          <span aria-hidden="true" className="mr-1.5">
                            {emoji}
                          </span>
                          {label}
                        </span>
                        <span className="num text-[0.82rem] text-muted text-right">
                          {g.nights === 0
                            ? "sem noites registradas"
                            : `crise em ${g.withCrisis} de ${plural(g.nights, "dia", "dias")}${g.rate !== null ? ` (${pct(g.rate)})` : ""}`}
                        </span>
                      </div>
                      <ProgressBar pct={(g.rate ?? 0) * 100} />
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {p.moodByDay.length > 0 && (
              <Section title="Humor por dia" footer="Média do dia, de 1 (muito difícil) a 5 (ótimo).">
                <ColumnChart
                  caption="Humor médio por dia, de 1 a 5"
                  valueHeader="Humor médio"
                  maxValue={5}
                  formatValue={(v) => formatDecimal(v)}
                  height={96}
                  data={p.moodByDay.map((m) => {
                    const o = moodOption(Math.round(m.avg));
                    return {
                      key: m.day,
                      label: shortDayLabel(m.day),
                      value: m.avg,
                      title: `${shortDayLabel(m.day)}: ${formatDecimal(m.avg)}${o ? ` (${o.label.toLowerCase()})` : ""}`,
                    };
                  })}
                />
              </Section>
            )}

            {p.healthTags.length > 0 && (
              <Section title="Saúde" footer={`${plural(t.healthEvents, "registro de saúde", "registros de saúde")} no período.`}>
                <BarList caption="Sintomas registrados" items={rankedItems(p.healthTags, "dos registros")} />
              </Section>
            )}
          </>
        )}

        <Notice title="Padrões não são causas">
          O que aparece aqui são coincidências nos registros da família, não explicações. Leve estes números para a equipe
          que acompanha {name}: são eles que ajudam a interpretar.
        </Notice>

        <Link href="/relatorios" className="btn btn-lg w-full no-print">
          <Icon name="file" size={20} /> Gerar relatório para a consulta
        </Link>

        <HealthDisclaimer className="text-center" />
      </div>
    </>
  );
}
