import {
  CONTACT_KINDS,
  EVENT_TYPES,
  FOOD_STATUS,
  HEALTH_TAGS,
  HELPED,
  INTENSITY,
  LOCATIONS,
  LOG_TYPES,
  MILESTONE_AREAS,
  SLEEP_QUALITY,
  TRIGGERS,
  labelOf,
  optionOf,
  type Option,
} from "@/lib/constants";
import { formatDate, formatDateTime, formatDuration, formatTime, localWeekday, toLocalDateInput } from "@/lib/dates";
import { DAY_PERIODS, type Ranked } from "@/lib/patterns";
import { formatHours, moodOption, plural, shortDayLabel, wakingsText } from "@/lib/diary";
import {
  REPORT_MAX_CRISES,
  decimal,
  isReportEmpty,
  overallPresence,
  periodText,
  type ReportCrisis,
  type ReportData,
  type ReportSleepNight,
} from "@/lib/report-utils";
import { HealthDisclaimer, ProgressBar, Stat } from "@/components/ui";

/*
 * Relatório completo e imprimível, usado em /relatorios/ver (dentro do app)
 * e em /r/[token] (link de leitura, sem login). Só mostra; nenhum controle
 * de edição aqui. Cada seção só aparece quando há dados.
 */

const BOX =
  "rounded-[18px] border border-[var(--border)] bg-[var(--card)] shadow-[var(--shadow)] print:shadow-none print:border-[#ccc]";

const WEEKDAY_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** "06/10/2026 (ter) · 18:30" */
function when(d: Date, allDay = false): string {
  const day = `${formatDate(d)} (${WEEKDAY_SHORT[localWeekday(d)]})`;
  return allDay ? day : `${day} · ${formatTime(d)}`;
}

function opt(list: readonly Option[], value: string | number | null | undefined): Option | undefined {
  return value === null || value === undefined ? undefined : optionOf(list, String(value));
}

function OptText({ list, value }: { list: readonly Option[]; value: string | number | null | undefined }) {
  const o = opt(list, value);
  if (!o) return null;
  return (
    <>
      {o.emoji && (
        <span aria-hidden="true" className="mr-1">
          {o.emoji}
        </span>
      )}
      {o.label}
    </>
  );
}

function Section({
  id,
  title,
  emoji,
  children,
  footer,
}: {
  id: string;
  title: string;
  emoji: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="space-y-2">
      <h2 id={id} className="flex items-center gap-2 px-1 text-[1.08rem] font-bold break-after-avoid">
        <span aria-hidden="true">{emoji}</span>
        {title}
      </h2>
      <div className={`${BOX} p-4 space-y-4`}>{children}</div>
      {footer && <p className="section-footer">{footer}</p>}
    </section>
  );
}

function SubTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="text-[0.8rem] font-semibold uppercase tracking-wide text-muted mb-1.5">{children}</h3>;
}

function Facts({ items }: { items: [string, React.ReactNode][] }) {
  const shown = items.filter(([, v]) => v !== null && v !== undefined && v !== "");
  if (shown.length === 0) return null;
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
      {shown.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-[0.78rem] text-muted">{k}</dt>
          <dd className="text-[0.95rem] break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function RankList({ title, items, ofWhat, max = 5 }: { title: string; items: Ranked[]; ofWhat: string; max?: number }) {
  if (items.length === 0) return null;
  return (
    <div className="break-inside-avoid">
      <SubTitle>{title}</SubTitle>
      <ul className="space-y-1">
        {items.slice(0, max).map((r) => (
          <li key={r.value} className="flex items-baseline justify-between gap-3 text-[0.93rem]">
            <span className="min-w-0">
              {r.emoji && (
                <span aria-hidden="true" className="mr-1">
                  {r.emoji}
                </span>
              )}
              {r.label}
            </span>
            <span className="num text-muted text-[0.85rem] shrink-0">
              {plural(r.count, "vez", "vezes")} · {pct(r.pct)} {ofWhat}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Tags({ values, list }: { values: readonly string[]; list: readonly Option[] }) {
  if (values.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap gap-1.5 align-middle">
      {values.map((v) => {
        const o = optionOf(list, v);
        return (
          <span key={v} className="chip !text-[0.78rem] print:!px-0">
            {o?.emoji && <span aria-hidden="true">{o.emoji}</span>}
            {o?.label ?? v}
          </span>
        );
      })}
    </span>
  );
}

function NameChips({ names }: { names: readonly string[] }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {names.map((n) => (
        <span key={n} className="chip !text-[0.8rem] !font-medium">
          {n}
        </span>
      ))}
    </span>
  );
}

function Divided({ children }: { children: React.ReactNode }) {
  return <ul className="divide-y divide-[var(--separator)] print:divide-[#ddd]">{children}</ul>;
}

function TextBlock({ text }: { text: string }) {
  return <p className="whitespace-pre-wrap break-words text-[0.93rem] leading-relaxed">{text}</p>;
}

// ───────────────────────── Seções ─────────────────────────

function Header({ data }: { data: ReportData }) {
  const c = data.child;
  return (
    <header className={`${BOX} p-5 space-y-4`}>
      <div className="flex items-start gap-3">
        <span className="avatar !w-12 !h-12 !text-2xl print:hidden" aria-hidden="true">
          {c.emoji}
        </span>
        <div className="min-w-0">
          <p className="text-[0.75rem] font-semibold uppercase tracking-wide text-muted">Relatório de acompanhamento</p>
          <h1 className="page-title break-words">{c.name}</h1>
        </div>
      </div>
      <Facts
        items={[
          ["Idade", c.ageText ?? "Não informada"],
          ["Situação", c.diagnosisSince ? `${c.diagnosisLabel} (desde ${c.diagnosisSince})` : c.diagnosisLabel],
          ["Nível de suporte", c.supportLevelLabel ?? "Não informado"],
          ["Comunicação", c.communicationLabel ?? "Não informada"],
          ["Período", periodText(data.from, data.lastDay, data.days)],
          ["Gerado em", formatDateTime(data.generatedAt)],
        ]}
      />
      <p className="text-[0.82rem] text-muted border-t border-[var(--separator)] pt-3">
        Informações registradas pela família no Caminho Azul. Não é um laudo nem uma avaliação profissional.
      </p>
    </header>
  );
}

function Numbers({ data }: { data: ReportData }) {
  const t = data.patterns.totals;
  const mood = t.moodAvg !== null ? moodOption(Math.round(t.moodAvg)) : undefined;
  const presence = overallPresence(data.therapies);
  const stats: { label: string; value: React.ReactNode; sub?: string }[] = [
    { label: "Registros no diário", value: t.logs, sub: `em ${plural(data.days, "dia", "dias")}` },
    { label: "Crises", value: t.crises, sub: t.crises ? (t.crisesStrong ? plural(t.crisesStrong, "forte", "fortes") : "nenhuma forte") : undefined },
  ];
  if (t.avgCrisisMinutes !== null) stats.push({ label: "Duração média da crise", value: formatDuration(Math.round(t.avgCrisisMinutes)) });
  if (t.sleepAvgHours !== null) stats.push({ label: "Sono médio", value: formatHours(t.sleepAvgHours), sub: plural(t.sleepNights, "noite registrada", "noites registradas") });
  if (mood && t.moodAvg !== null) {
    stats.push({ label: "Humor médio", value: `${mood.emoji} ${decimal(t.moodAvg)}`, sub: `${mood.label} · ${plural(t.moodCount, "registro", "registros")}` });
  }
  if (data.adherence.pct !== null) {
    stats.push({ label: "Doses marcadas como dadas", value: `${data.adherence.pct}%`, sub: `${data.adherence.given} de ${data.adherence.expected} previstas` });
  }
  if (presence.pct !== null) {
    stats.push({ label: "Presença em terapias e consultas", value: `${presence.pct}%`, sub: `${presence.done} de ${presence.done + presence.missed}` });
  }
  if (data.conquests.length > 0) stats.push({ label: "Conquistas", value: data.conquests.length, sub: "registradas no período" });

  return (
    <section aria-labelledby="numeros" className="space-y-2">
      <h2 id="numeros" className="flex items-center gap-2 px-1 text-[1.08rem] font-bold">
        <span aria-hidden="true">📊</span>Resumo em números
      </h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="break-inside-avoid">
            <Stat label={s.label} value={s.value} sub={s.sub} />
          </div>
        ))}
      </div>
    </section>
  );
}

function Insights({ data }: { data: ReportData }) {
  const list = data.patterns.insights;
  if (list.length === 0) return null;
  return (
    <Section
      id="insights"
      title="O que os registros mostram"
      emoji="💡"
      footer="São coisas que aparecem juntas nos registros da família, não causas nem diagnóstico."
    >
      <ul className="space-y-2">
        {list.map((s) => (
          <li key={s} className="flex gap-2 text-[0.95rem]">
            <span aria-hidden="true" className="text-accent">
              •
            </span>
            <span>{s}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function CrisisItem({ c }: { c: ReportCrisis }) {
  const facts = [
    c.durationMin ? `Duração: ${formatDuration(c.durationMin)}` : null,
    c.location ? `Local: ${labelOf(LOCATIONS, c.location, c.location)}` : null,
  ].filter(Boolean);
  const abc: [string, string | null][] = [
    ["Antes", c.antecedent],
    ["Durante", c.behavior],
    ["Depois", c.consequence],
    ["Observações", c.note],
  ];
  const texts = abc.filter((x): x is [string, string] => Boolean(x[1]));
  return (
    <li className="py-3 first:pt-0 last:pb-0 break-inside-avoid space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-semibold num">{when(c.at)}</p>
        {c.intensity !== null && (
          <p className="text-[0.88rem]">
            <OptText list={INTENSITY} value={c.intensity} />
          </p>
        )}
      </div>
      {facts.length > 0 && <p className="text-[0.88rem] text-muted">{facts.join(" · ")}</p>}
      {c.triggers.length > 0 && (
        <p className="text-[0.9rem]">
          <span className="text-muted mr-1.5">Gatilhos:</span>
          <Tags values={c.triggers} list={TRIGGERS} />
        </p>
      )}
      {c.helped.length > 0 && (
        <p className="text-[0.9rem]">
          <span className="text-muted mr-1.5">O que ajudou:</span>
          <Tags values={c.helped} list={HELPED} />
        </p>
      )}
      {texts.length > 0 && (
        <dl className="mt-2 space-y-2 rounded-xl bg-[var(--fill)] p-3 print:bg-transparent print:p-0 print:pl-3 print:border-l-2 print:border-[#ccc] print:rounded-none">
          {texts.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[0.72rem] font-semibold uppercase tracking-wide text-muted">{k}</dt>
              <dd className="whitespace-pre-wrap break-words text-[0.92rem] leading-relaxed">{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
}

function Crises({ data }: { data: ReportData }) {
  if (data.crisesTotal === 0) return null;
  const p = data.patterns;
  const t = p.totals;
  return (
    <Section
      id="crises"
      title="Crises"
      emoji="🌩️"
      footer={
        data.crisesTotal > data.crises.length
          ? `Mostrando as ${REPORT_MAX_CRISES} crises mais recentes de ${data.crisesTotal}. Os números acima consideram todas.`
          : undefined
      }
    >
      <Facts
        items={[
          ["Total no período", `${plural(t.crises, "crise", "crises")}${t.crisesStrong ? ` (${plural(t.crisesStrong, "forte", "fortes")})` : ""}`],
          ["Intensidade média", t.avgIntensity !== null ? `${decimal(t.avgIntensity)} (1 = leve, 3 = forte)` : null],
          ["Duração média", t.avgCrisisMinutes !== null ? formatDuration(Math.round(t.avgCrisisMinutes)) : null],
          [
            "Hora do dia",
            DAY_PERIODS.filter((d) => p.crisesByPeriod[d.value] > 0)
              .map((d) => `${d.label} (${d.range}): ${p.crisesByPeriod[d.value]}`)
              .join(" · "),
          ],
        ]}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <RankList title="O que apareceu antes" items={p.topTriggers} ofWhat="das crises" />
        <RankList title="O que ajudou a acalmar" items={p.topHelped} ofWhat="das crises" />
        <RankList title="Onde aconteceram" items={p.topLocations} ofWhat="das crises" />
      </div>
      <div>
        <SubTitle>Crise a crise (mais recentes primeiro)</SubTitle>
        <Divided>
          {data.crises.map((c) => (
            <CrisisItem key={c.id} c={c} />
          ))}
        </Divided>
      </div>
    </Section>
  );
}

function nightLabel(n: ReportSleepNight): string {
  if (n.start && n.end) {
    const a = toLocalDateInput(n.start);
    const b = toLocalDateInput(n.end);
    return a === b ? shortDayLabel(b) : `${shortDayLabel(a)} → ${shortDayLabel(b)}`;
  }
  return shortDayLabel(n.day);
}

function Sleep({ data }: { data: ReportData }) {
  if (data.sleep.length === 0) return null;
  const t = data.patterns.totals;
  const { afterBad, afterGood } = data.patterns.sleepVsCrises;
  return (
    <Section id="sono" title="Sono" emoji="🌙">
      <Facts
        items={[
          ["Média por noite", t.sleepAvgHours !== null ? formatHours(t.sleepAvgHours) : null],
          ["Noites registradas", String(t.sleepNights)],
          ["Noites ruins", String(t.sleepBadNights)],
          ["Despertares por noite (média)", t.avgWakings !== null ? decimal(t.avgWakings) : null],
          [
            "Crise no dia seguinte",
            afterBad.nights + afterGood.nights > 0
              ? `depois de noite ruim: ${afterBad.withCrisis} de ${afterBad.nights} · depois de noite boa: ${afterGood.withCrisis} de ${afterGood.nights}`
              : null,
          ],
        ]}
      />
      <div>
        <SubTitle>Noite a noite</SubTitle>
        <Divided>
          {data.sleep.map((n) => {
            const parts = [
              n.start && n.end ? `${formatTime(n.start)} – ${formatTime(n.end)}` : null,
              n.hours !== null ? formatHours(n.hours) : null,
              n.wakings !== null ? wakingsText(n.wakings) : null,
            ].filter(Boolean);
            const q = opt(SLEEP_QUALITY, n.quality);
            return (
              <li key={n.id} className="py-2 first:pt-0 last:pb-0 break-inside-avoid">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="font-medium num">{nightLabel(n)}</span>
                  {q && (
                    <span className="text-[0.88rem]">
                      <span aria-hidden="true" className="mr-1">
                        {q.emoji}
                      </span>
                      Noite {q.label.toLowerCase()}
                    </span>
                  )}
                </div>
                {parts.length > 0 && <p className="text-[0.88rem] text-muted num">{parts.join(" · ")}</p>}
                {n.note && <p className="text-[0.88rem] whitespace-pre-wrap break-words mt-0.5">{n.note}</p>}
              </li>
            );
          })}
        </Divided>
      </div>
    </Section>
  );
}

function Mood({ data }: { data: ReportData }) {
  const days = data.patterns.moodByDay;
  if (days.length === 0) return null;
  const t = data.patterns.totals;
  const avg = t.moodAvg !== null ? moodOption(Math.round(t.moodAvg)) : undefined;
  return (
    <Section id="humor" title="Humor por dia" emoji="🙂" footer="Quando há mais de um registro no dia, aparece a média.">
      {avg && t.moodAvg !== null && (
        <p className="text-[0.95rem]">
          Humor médio no período:{" "}
          <strong>
            <span aria-hidden="true">{avg.emoji}</span> {avg.label}
          </strong>{" "}
          <span className="text-muted">
            ({decimal(t.moodAvg)} de 5, em {plural(t.moodCount, "registro", "registros")})
          </span>
        </p>
      )}
      <ul className="grid grid-cols-3 sm:grid-cols-5 gap-2">
        {days.map((d) => {
          const m = moodOption(Math.round(d.avg));
          return (
            <li
              key={d.day}
              className="rounded-xl bg-[var(--fill)] px-2 py-2 text-center break-inside-avoid print:bg-transparent print:border print:border-[#ddd]"
            >
              <span className="block text-[0.75rem] text-muted num">{shortDayLabel(d.day)}</span>
              <span className="block text-xl leading-tight" aria-hidden="true">
                {m?.emoji ?? "·"}
              </span>
              <span className="block text-[0.72rem]">{m?.label ?? decimal(d.avg)}</span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function Food({ data }: { data: ReportData }) {
  const f = data.food;
  const hasList = f.accepted.length + f.trying.length + f.refused.length > 0;
  if (f.logs === 0 && f.eaten.length === 0 && !hasList) return null;
  return (
    <Section
      id="alimentacao"
      title="Alimentação"
      emoji="🍎"
      footer={hasList ? "A lista de alimentos mostra a situação de hoje, não só a do período." : undefined}
    >
      {f.logs > 0 && (
        <div>
          <SubTitle>Refeições registradas ({f.logs})</SubTitle>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[0.93rem]">
            {FOOD_STATUS.map((s) => (
              <li key={s.value}>
                <span aria-hidden="true" className="mr-1">
                  {s.emoji}
                </span>
                {s.label}: <strong className="num">{f.status[s.value as keyof typeof f.status]}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}
      {f.eaten.length > 0 && (
        <div>
          <SubTitle>Mais anotados nas refeições</SubTitle>
          <NameChips names={f.eaten.map((e) => (e.count > 1 ? `${e.name} ×${e.count}` : e.name))} />
        </div>
      )}
      {f.accepted.length > 0 && (
        <div>
          <SubTitle>✅ Aceita</SubTitle>
          <NameChips names={f.accepted} />
        </div>
      )}
      {f.trying.length > 0 && (
        <div>
          <SubTitle>🧪 Experimentando</SubTitle>
          <NameChips names={f.trying.map((t) => (t.tries > 0 ? `${t.name} (${plural(t.tries, "tentativa", "tentativas")})` : t.name))} />
        </div>
      )}
      {f.refused.length > 0 && (
        <div>
          <SubTitle>⛔ Recusa</SubTitle>
          <NameChips names={f.refused} />
        </div>
      )}
    </Section>
  );
}

function Health({ data }: { data: ReportData }) {
  if (data.health.length === 0) return null;
  const tags = data.patterns.healthTags;
  return (
    <Section id="saude" title="Saúde" emoji="🌡️">
      {tags.length > 0 && (
        <div>
          <SubTitle>Sintomas mais registrados</SubTitle>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[0.93rem]">
            {tags.map((r) => (
              <li key={r.value}>
                {r.emoji && (
                  <span aria-hidden="true" className="mr-1">
                    {r.emoji}
                  </span>
                )}
                {r.label}: <strong className="num">{r.count}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <SubTitle>Registros</SubTitle>
        <Divided>
          {data.health.map((h) => (
            <li key={h.id} className="py-2.5 first:pt-0 last:pb-0 break-inside-avoid space-y-1">
              <p className="font-medium num">{when(h.at)}</p>
              {h.tags.length > 0 && <Tags values={h.tags} list={HEALTH_TAGS} />}
              {h.note && <TextBlock text={h.note} />}
            </li>
          ))}
        </Divided>
      </div>
    </Section>
  );
}

function Medications({ data }: { data: ReportData }) {
  if (data.medications.length === 0) return null;
  const all = data.adherence;
  return (
    <Section
      id="medicacoes"
      title="Medicações em uso"
      emoji="💊"
      footer="Doses marcadas como dadas ÷ doses previstas pelos horários cadastrados, desde que o remédio foi cadastrado no app. Dose sem marcação não quer dizer que não foi dada."
    >
      <p className="text-[0.85rem] text-muted">
        Remédios prescritos por profissional e registrados pela família. O Caminho Azul não indica nem ajusta medicação.
      </p>
      <Divided>
        {data.medications.map((m) => {
          const a = m.adherence;
          return (
            <li key={m.id} className="py-3 first:pt-0 last:pb-0 break-inside-avoid space-y-1">
              <p>
                <strong>{m.name}</strong> <span className="text-muted">· {m.dosage}</span>
              </p>
              <p className="text-[0.9rem] num">
                <span className="text-muted">Horários: </span>
                {m.times.length ? m.times.join(" · ") : "sem horário fixo"}
              </p>
              {m.prescriber && (
                <p className="text-[0.9rem]">
                  <span className="text-muted">Prescrito por: </span>
                  {m.prescriber}
                </p>
              )}
              {m.endedOn && <p className="text-[0.9rem] text-warn">Encerrado em {formatDate(m.endedOn)}</p>}
              {a.pct !== null ? (
                <div className="pt-1 space-y-1">
                  <p className="text-[0.9rem]">
                    <span className="text-muted">Doses dadas: </span>
                    <strong className="num">{a.pct}%</strong>{" "}
                    <span className="text-muted num">
                      ({a.given} de {a.expected}
                      {a.skipped ? ` · ${plural(a.skipped, "não dada", "não dadas")}` : ""}
                      {a.unmarked ? ` · ${a.unmarked} sem marcação` : ""})
                    </span>
                  </p>
                  <div className="no-print max-w-xs">
                    <ProgressBar pct={a.pct} color="var(--pos)" />
                  </div>
                </div>
              ) : (
                <p className="text-[0.85rem] text-muted">Sem doses previstas para conferir neste período.</p>
              )}
            </li>
          );
        })}
      </Divided>
      {data.medications.length > 1 && all.pct !== null && (
        <p className="text-[0.93rem] border-t border-[var(--separator)] pt-3">
          No total: <strong className="num">{all.pct}%</strong> das doses previstas foram marcadas como dadas{" "}
          <span className="text-muted num">
            ({all.given} de {all.expected})
          </span>
          .
        </p>
      )}
    </Section>
  );
}

function Therapies({ data }: { data: ReportData }) {
  if (data.therapies.length === 0) return null;
  const presence = overallPresence(data.therapies);
  return (
    <Section
      id="terapias"
      title="Terapias e consultas"
      emoji="🧩"
      footer="Presença = realizadas ÷ (realizadas + faltas). Canceladas e remarcadas não contam como falta."
    >
      <Divided>
        {data.therapies.map((t) => {
          const parts = [
            `✅ ${t.REALIZADA} ${t.REALIZADA === 1 ? "aconteceu" : "aconteceram"}`,
            `❌ ${plural(t.FALTA, "falta", "faltas")}`,
            t.CANCELADA ? `🚫 ${plural(t.CANCELADA, "cancelada", "canceladas")}` : null,
            t.REMARCADA ? `🔁 ${plural(t.REMARCADA, "remarcada", "remarcadas")}` : null,
            t.unmarked ? `${t.unmarked} sem anotação` : null,
          ].filter(Boolean);
          return (
            <li key={t.type} className="py-2.5 first:pt-0 last:pb-0 break-inside-avoid">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-medium">
                  <span aria-hidden="true" className="mr-1">
                    {t.emoji}
                  </span>
                  {t.label}
                </span>
                {t.presencePct !== null && (
                  <span className="text-[0.9rem]">
                    Presença: <strong className="num">{t.presencePct}%</strong>
                  </span>
                )}
              </div>
              <p className="text-[0.88rem] text-muted num">{parts.join(" · ")}</p>
            </li>
          );
        })}
      </Divided>
      {data.therapies.length > 1 && presence.pct !== null && (
        <p className="text-[0.93rem] border-t border-[var(--separator)] pt-3">
          Presença geral: <strong className="num">{presence.pct}%</strong>{" "}
          <span className="text-muted num">
            ({presence.done} de {presence.done + presence.missed})
          </span>
        </p>
      )}
      {data.absences.length > 0 && (
        <div>
          <SubTitle>Faltas</SubTitle>
          <Divided>
            {data.absences.map((a) => (
              <li key={a.key} className="py-2 first:pt-0 last:pb-0 break-inside-avoid">
                <p className="font-medium num">{when(a.at, a.allDay)}</p>
                <p className="text-[0.9rem]">
                  <span aria-hidden="true" className="mr-1">
                    {optionOf(EVENT_TYPES, a.type)?.emoji ?? "📌"}
                  </span>
                  {a.title}
                </p>
              </li>
            ))}
          </Divided>
        </div>
      )}
    </Section>
  );
}

function Conquests({ data }: { data: ReportData }) {
  if (data.conquests.length === 0) return null;
  return (
    <Section id="conquistas" title="Conquistas e marcos" emoji="⭐">
      <Divided>
        {data.conquests.map((c) => {
          const area = opt(MILESTONE_AREAS, c.area);
          return (
            <li key={c.key} className="py-2.5 first:pt-0 last:pb-0 break-inside-avoid space-y-0.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="text-[0.85rem] text-muted num">{formatDate(c.at)}</span>
                {area && (
                  <span className="chip !text-[0.75rem]">
                    <span aria-hidden="true">{area.emoji}</span>
                    {area.label}
                  </span>
                )}
              </div>
              {c.title && <p className="font-semibold">{c.title}</p>}
              {c.note && <TextBlock text={c.note} />}
            </li>
          );
        })}
      </Divided>
    </Section>
  );
}

function Questions({ data }: { data: ReportData }) {
  if (data.questions.length === 0) return null;
  return (
    <Section id="perguntas" title="Perguntas pendentes para a equipe" emoji="❓" footer="Dúvidas anotadas pela família neste período que ainda não tiveram resposta.">
      <ol className="space-y-3 list-decimal pl-5">
        {data.questions.map((q) => (
          <li key={q.id} className="break-inside-avoid pl-1">
            <p className="whitespace-pre-wrap break-words text-[0.95rem]">{q.text}</p>
            {q.forKind && <p className="text-[0.8rem] text-muted">Para: {labelOf(CONTACT_KINDS, q.forKind, "Equipe")}</p>}
          </li>
        ))}
      </ol>
    </Section>
  );
}

function Notes({ data }: { data: ReportData }) {
  if (data.notes.length === 0) return null;
  return (
    <Section
      id="anotacoes"
      title="Anotações"
      emoji="📝"
      footer={data.notesTotal > data.notes.length ? `Mostrando as ${data.notes.length} anotações mais recentes de ${data.notesTotal}.` : undefined}
    >
      <Divided>
        {data.notes.map((n) => {
          const type = optionOf(LOG_TYPES, n.type);
          return (
            <li key={n.id} className="py-2.5 first:pt-0 last:pb-0 break-inside-avoid space-y-0.5">
              <p className="text-[0.85rem] text-muted num">
                {when(n.at)}
                {n.type !== "NOTA" && type ? ` · ${type.emoji ?? ""} ${type.label}` : ""}
              </p>
              <TextBlock text={n.text} />
            </li>
          );
        })}
      </Divided>
    </Section>
  );
}

// ───────────────────────── Relatório ─────────────────────────

export function ReportView({ data, emptyAction }: { data: ReportData; emptyAction?: React.ReactNode }) {
  const empty = isReportEmpty(data);
  return (
    <article className="space-y-7 print:space-y-5" aria-label={`Relatório de ${data.child.callName}`}>
      <Header data={data} />
      {empty ? (
        <section className={`${BOX} p-6 text-center space-y-3`}>
          <div className="text-4xl" aria-hidden="true">
            📭
          </div>
          <p className="font-semibold">Nenhum registro neste período</p>
          <p className="text-[0.92rem] text-muted">
            O relatório reúne o diário (crises, sono, humor, alimentação), as medicações, a presença nas terapias e as
            perguntas para a equipe. Escolha um período maior ou comece a registrar no dia a dia.
          </p>
          {emptyAction && <div className="no-print pt-1">{emptyAction}</div>}
        </section>
      ) : (
        <>
          <Numbers data={data} />
          <Insights data={data} />
          <Crises data={data} />
          <Sleep data={data} />
          <Mood data={data} />
          <Food data={data} />
          <Health data={data} />
          <Medications data={data} />
          <Therapies data={data} />
          <Conquests data={data} />
          <Questions data={data} />
          <Notes data={data} />
        </>
      )}
      <footer className="space-y-2 border-t border-[var(--separator)] pt-4">
        <HealthDisclaimer />
        <p className="text-[0.8rem] text-muted">
          Relatório gerado em {formatDateTime(data.generatedAt)} com os registros feitos pela família no Caminho Azul. Os
          padrões mostram o que aparece junto nos registros, não causas.
        </p>
      </footer>
    </article>
  );
}
