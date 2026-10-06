/*
 * Padrões do diário: números e frases simples a partir dos registros.
 * Usado em /padroes, no relatório (e no link compartilhado) e na tela inicial.
 * Funções puras, testadas em patterns.test.ts.
 *
 * IMPORTANTE: são associações nos registros da família, não causas nem
 * diagnóstico. As frases sempre usam linguagem descritiva ("foi registrado",
 * "aconteceram"), nunca prescritiva.
 */

import { HEALTH_TAGS, HELPED, LOCATIONS, TRIGGERS, type Option } from "./constants";
import { DAY_MS, addDays, localHour, localWeekday, parseLocalDate, toLocalDateInput } from "./dates";

export type LogLite = {
  type: string;
  occurredAt: Date;
  mood?: number | null;
  intensity?: number | null;
  durationMin?: number | null;
  triggers?: string[];
  helped?: string[];
  location?: string | null;
  sleepStart?: Date | null;
  sleepEnd?: Date | null;
  wakings?: number | null;
  sleepQuality?: number | null;
  foodStatus?: string | null;
  healthTags?: string[];
};

export type Ranked = { value: string; label: string; emoji?: string; count: number; pct: number };

export type DayPeriod = "MADRUGADA" | "MANHA" | "TARDE" | "NOITE";
export const DAY_PERIODS: { value: DayPeriod; label: string; range: string }[] = [
  { value: "MADRUGADA", label: "Madrugada", range: "0h–6h" },
  { value: "MANHA", label: "Manhã", range: "6h–12h" },
  { value: "TARDE", label: "Tarde", range: "12h–18h" },
  { value: "NOITE", label: "Noite", range: "18h–24h" },
];
export const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export type Patterns = {
  from: Date;
  to: Date;
  days: number;
  totals: {
    logs: number;
    crises: number;
    crisesStrong: number;
    avgIntensity: number | null;
    avgCrisisMinutes: number | null;
    moodAvg: number | null;
    moodCount: number;
    sleepNights: number;
    sleepAvgHours: number | null;
    sleepBadNights: number;
    avgWakings: number | null;
    foodLogs: number;
    foodRefusals: number;
    achievements: number;
    healthEvents: number;
  };
  /** Crises por semana (início da semana = segunda-feira, dia local). */
  crisesByWeek: { weekStart: string; count: number }[];
  /** Crises por dia (dia local), todos os dias do período. */
  crisesByDay: { day: string; count: number }[];
  /** Humor médio por dia (só dias com registro). */
  moodByDay: { day: string; avg: number }[];
  /** Horas de sono por noite (dia do despertar). */
  sleepByNight: { day: string; hours: number; quality: number | null }[];
  crisesByPeriod: Record<DayPeriod, number>;
  crisesByWeekday: number[];
  topTriggers: Ranked[];
  topHelped: Ranked[];
  topLocations: Ranked[];
  healthTags: Ranked[];
  /** Comparação da primeira com a segunda metade do período. */
  trend: { firstHalf: number; secondHalf: number; direction: "up" | "down" | "same" };
  /** Dia seguinte a noite ruim x boa: em quantos houve crise. */
  sleepVsCrises: {
    afterBad: { nights: number; withCrisis: number; rate: number | null };
    afterGood: { nights: number; withCrisis: number; rate: number | null };
  };
  insights: string[];
};

function rank(values: string[], options: readonly Option[], total: number): Ranked[] {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()]
    .map(([value, count]) => {
      const o = options.find((x) => x.value === value);
      return { value, label: o?.label ?? value, emoji: o?.emoji, count, pct: total ? count / total : 0 };
    })
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function periodOf(d: Date): DayPeriod {
  const h = localHour(d);
  if (h < 6) return "MADRUGADA";
  if (h < 12) return "MANHA";
  if (h < 18) return "TARDE";
  return "NOITE";
}

/** Segunda-feira (dia local "YYYY-MM-DD") da semana que contém `d`. */
export function weekStartKey(d: Date): string {
  const wd = localWeekday(d); // 0 = domingo
  const back = (wd + 6) % 7;
  return toLocalDateInput(addDays(parseLocalDate(toLocalDateInput(d)), -back));
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const round1 = (x: number | null) => (x === null ? null : Math.round(x * 10) / 10);
const pctText = (x: number) => `${Math.round(x * 100)}%`;

/** Horas dormidas de um registro de sono (null se incompleto ou absurdo). */
export function sleepHours(l: Pick<LogLite, "sleepStart" | "sleepEnd">): number | null {
  if (!l.sleepStart || !l.sleepEnd) return null;
  const h = (l.sleepEnd.getTime() - l.sleepStart.getTime()) / 3_600_000;
  return h > 0 && h <= 20 ? h : null;
}

/**
 * Calcula os padrões dos registros com occurredAt em [from, to).
 * `logs` pode vir com registros fora do período; eles são ignorados.
 */
export function computePatterns(allLogs: LogLite[], from: Date, to: Date): Patterns {
  const logs = allLogs.filter((l) => l.occurredAt >= from && l.occurredAt < to);
  const days = Math.max(1, Math.round((to.getTime() - from.getTime()) / DAY_MS));
  const crises = logs.filter((l) => l.type === "CRISE");
  const moods = logs.filter((l) => l.type === "HUMOR" && l.mood);
  const sleeps = logs.filter((l) => l.type === "SONO");
  const foods = logs.filter((l) => l.type === "ALIMENTACAO" && l.foodStatus);
  const health = logs.filter((l) => l.type === "SAUDE");

  // Por dia
  const dayKeys: string[] = [];
  for (let t = parseLocalDate(toLocalDateInput(from)).getTime(); t < to.getTime(); t += DAY_MS) {
    dayKeys.push(toLocalDateInput(new Date(t)));
  }
  const crisisDay = new Map<string, number>();
  for (const c of crises) {
    const k = toLocalDateInput(c.occurredAt);
    crisisDay.set(k, (crisisDay.get(k) ?? 0) + 1);
  }
  const crisesByDay = dayKeys.map((day) => ({ day, count: crisisDay.get(day) ?? 0 }));

  const weekMap = new Map<string, number>();
  for (const day of dayKeys) weekMap.set(weekStartKey(parseLocalDate(day)), 0);
  for (const c of crises) {
    const k = weekStartKey(c.occurredAt);
    weekMap.set(k, (weekMap.get(k) ?? 0) + 1);
  }
  const crisesByWeek = [...weekMap.entries()].sort().map(([weekStart, count]) => ({ weekStart, count }));

  const moodDay = new Map<string, number[]>();
  for (const m of moods) {
    const k = toLocalDateInput(m.occurredAt);
    moodDay.set(k, [...(moodDay.get(k) ?? []), m.mood!]);
  }
  const moodByDay = [...moodDay.entries()].sort().map(([day, xs]) => ({ day, avg: round1(avg(xs))! }));

  const sleepByNight = sleeps
    .map((s) => ({ day: toLocalDateInput(s.sleepEnd ?? s.occurredAt), hours: sleepHours(s), quality: s.sleepQuality ?? null }))
    .filter((s): s is { day: string; hours: number; quality: number | null } => s.hours !== null)
    .map((s) => ({ ...s, hours: Math.round(s.hours * 10) / 10 }))
    .sort((a, b) => a.day.localeCompare(b.day));

  const crisesByPeriod: Record<DayPeriod, number> = { MADRUGADA: 0, MANHA: 0, TARDE: 0, NOITE: 0 };
  const crisesByWeekday = [0, 0, 0, 0, 0, 0, 0];
  for (const c of crises) {
    crisesByPeriod[periodOf(c.occurredAt)]++;
    crisesByWeekday[localWeekday(c.occurredAt)]++;
  }

  const topTriggers = rank(crises.flatMap((c) => c.triggers ?? []), TRIGGERS, crises.length);
  const topHelped = rank(crises.flatMap((c) => c.helped ?? []), HELPED, crises.length);
  const topLocations = rank(crises.map((c) => c.location).filter((x): x is string => Boolean(x)), LOCATIONS, crises.length);
  const healthTags = rank(health.flatMap((h) => h.healthTags ?? []), HEALTH_TAGS, health.length);

  // Tendência: metades do período
  const mid = from.getTime() + (to.getTime() - from.getTime()) / 2;
  const firstHalf = crises.filter((c) => c.occurredAt.getTime() < mid).length;
  const secondHalf = crises.length - firstHalf;
  const direction = secondHalf > firstHalf ? "up" : secondHalf < firstHalf ? "down" : "same";

  // Sono x crise no dia do despertar
  const qualityByWakeDay = new Map<string, number>();
  for (const s of sleeps) if (s.sleepQuality) qualityByWakeDay.set(toLocalDateInput(s.sleepEnd ?? s.occurredAt), s.sleepQuality);
  const group = (pred: (q: number) => boolean) => {
    const ds = [...qualityByWakeDay.entries()].filter(([, q]) => pred(q)).map(([d]) => d);
    const withCrisis = ds.filter((d) => (crisisDay.get(d) ?? 0) > 0).length;
    return { nights: ds.length, withCrisis, rate: ds.length ? withCrisis / ds.length : null };
  };
  const sleepVsCrises = { afterBad: group((q) => q === 1), afterGood: group((q) => q === 3) };

  const hoursList = sleepByNight.map((s) => s.hours);
  const totals = {
    logs: logs.length,
    crises: crises.length,
    crisesStrong: crises.filter((c) => c.intensity === 3).length,
    avgIntensity: round1(avg(crises.map((c) => c.intensity).filter((x): x is number => !!x))),
    avgCrisisMinutes: round1(avg(crises.map((c) => c.durationMin).filter((x): x is number => !!x))),
    moodAvg: round1(avg(moods.map((m) => m.mood!))),
    moodCount: moods.length,
    sleepNights: sleeps.length,
    sleepAvgHours: round1(avg(hoursList)),
    sleepBadNights: sleeps.filter((s) => s.sleepQuality === 1).length,
    avgWakings: round1(avg(sleeps.map((s) => s.wakings).filter((x): x is number => x !== null && x !== undefined))),
    foodLogs: foods.length,
    foodRefusals: foods.filter((f) => f.foodStatus === "RECUSOU").length,
    achievements: logs.filter((l) => l.type === "CONQUISTA").length,
    healthEvents: health.length,
  };

  // ── Frases ──
  const insights: string[] = [];
  if (totals.logs < 5) {
    insights.push("Ainda há poucos registros neste período. Com mais alguns dias de diário, os padrões começam a aparecer aqui.");
  }
  if (totals.crises === 0 && totals.logs >= 5) {
    insights.push("Nenhuma crise registrada neste período.");
  }
  if (totals.crises >= 3) {
    const [topPeriod, n] = (Object.entries(crisesByPeriod) as [DayPeriod, number][]).sort((a, b) => b[1] - a[1])[0];
    if (n / totals.crises >= 0.5) {
      const p = DAY_PERIODS.find((x) => x.value === topPeriod)!;
      insights.push(`${n} de ${totals.crises} crises aconteceram de ${p.label.toLowerCase()} (${p.range}).`);
    }
  }
  const t0 = topTriggers.find((t) => t.value !== "NAO_SEI");
  if (t0 && t0.count >= 3 && t0.pct >= 0.3) {
    insights.push(`O que mais apareceu antes das crises: ${t0.label.toLowerCase()} (${t0.count} ${t0.count === 1 ? "vez" : "vezes"}).`);
  }
  const h0 = topHelped.find((h) => h.value !== "NADA");
  if (h0 && h0.count >= 2) {
    insights.push(`O que mais ajudou a acalmar: ${h0.label.toLowerCase()} (${h0.count} vezes).`);
  }
  const { afterBad, afterGood } = sleepVsCrises;
  if (afterBad.nights >= 3 && afterGood.nights >= 3 && afterBad.rate !== null && afterGood.rate !== null && afterBad.rate - afterGood.rate >= 0.25) {
    insights.push(
      `Depois de noites ruins houve crise em ${pctText(afterBad.rate)} dos dias; depois de noites boas, em ${pctText(afterGood.rate)}. Vale comentar com a equipe.`
    );
  }
  if (totals.crises >= 4 && days >= 14) {
    if (direction === "down" && secondHalf <= firstHalf * 0.7) {
      insights.push(`As crises diminuíram na segunda metade do período (de ${firstHalf} para ${secondHalf}).`);
    } else if (direction === "up" && secondHalf >= Math.max(firstHalf * 1.4, firstHalf + 2)) {
      insights.push(`As crises aumentaram na segunda metade do período (de ${firstHalf} para ${secondHalf}). Algo mudou na rotina?`);
    }
  }
  if (totals.crises >= 5) {
    const max = Math.max(...crisesByWeekday);
    const wd = crisesByWeekday.indexOf(max);
    if (max / totals.crises >= 0.4) insights.push(`Muitas crises caíram na ${WEEKDAYS[wd]} (${max} de ${totals.crises}).`);
  }
  if (totals.foodLogs >= 5 && totals.foodRefusals / totals.foodLogs >= 0.4) {
    insights.push(`A criança recusou a refeição em ${pctText(totals.foodRefusals / totals.foodLogs)} dos registros de alimentação.`);
  }
  if (totals.sleepAvgHours !== null && totals.sleepNights >= 3) {
    insights.push(`Média de sono registrada: ${String(totals.sleepAvgHours).replace(".", ",")} horas por noite.`);
  }
  if (totals.achievements > 0) {
    insights.push(`${totals.achievements} ${totals.achievements === 1 ? "conquista registrada" : "conquistas registradas"} no período. 🎉`);
  }

  return {
    from,
    to,
    days,
    totals,
    crisesByWeek,
    crisesByDay,
    moodByDay,
    sleepByNight,
    crisesByPeriod,
    crisesByWeekday,
    topTriggers,
    topHelped,
    topLocations,
    healthTags,
    trend: { firstHalf, secondHalf, direction },
    sleepVsCrises,
    insights,
  };
}

/** Intervalo dos últimos N dias terminando agora (inclui hoje inteiro). */
export function lastDaysRange(n: number, now: Date = new Date()): { from: Date; to: Date } {
  const to = addDays(parseLocalDate(toLocalDateInput(now)), 1);
  return { from: addDays(to, -n), to };
}
