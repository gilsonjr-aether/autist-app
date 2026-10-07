/*
 * Regras puras das telas da Agenda (testadas em agenda-view.test.ts):
 * navegação por período, textos de repetição/horário, presença pendente,
 * taxa de presença e links do feed de calendário.
 */

import { z } from "zod";
import {
  addDays,
  formatDate,
  formatTime,
  formatWeekdayLong,
  localWeekday,
  parseLocalDate,
  toLocalDateInput,
} from "./dates";
import { EVENT_TYPES, RECURRENCE, REMINDERS, labelOf, type Option } from "./constants";
import { checkbox, optDateStr, optText, text } from "./forms";

/** Valor do <select> de criança para "Toda a família" (evento sem criança). */
export const FAMILY_SCOPE = "familia";

/** Quantos dias a lista da agenda mostra por vez. */
export const AGENDA_WINDOW_DAYS = 14;

/** Tipos em que faz sentido perguntar "Como foi?" (presença). */
export const ATTENDANCE_TYPES = ["TERAPIA", "CONSULTA", "EXAME", "ESCOLA"] as const;

export function tracksAttendance(type: string): boolean {
  return (ATTENDANCE_TYPES as readonly string[]).includes(type);
}

/** Status que tiram a ocorrência do calendário do celular. */
export const SKIPPED_STATUSES = ["CANCELADA", "REMARCADA"] as const;

/** Status que só podem ser marcados depois que o horário chegou. */
export const PAST_ONLY_STATUSES = ["REALIZADA", "FALTA"] as const;

/* ───────────── Período ───────────── */

/**
 * Valida ?inicio=YYYY-MM-DD. Inválido, vazio ou absurdo (fora de 2000–2100)
 * volta para hoje.
 */
export function resolveStartKey(raw: unknown, today: string): string {
  return typeof raw === "string" && isValidDateKey(raw) ? raw : today;
}

/** "2026-10-06" + 14 → "2026-10-20" (dias locais). */
export function shiftKey(key: string, days: number): string {
  return toLocalDateInput(addDays(parseLocalDate(key), days));
}

/** Janela [from, to) da lista a partir do dia inicial. */
export function windowRange(startKey: string, days = AGENDA_WINDOW_DAYS): { from: Date; to: Date } {
  const from = parseLocalDate(startKey);
  return { from, to: addDays(from, days) };
}

/* ───────────── Presença ───────────── */

/** Mesma chave usada por expandOccurrences (`${eventId}:${ISO}`). */
export function occurrenceKey(eventId: string, at: Date): string {
  return `${eventId}:${at.toISOString()}`;
}

/**
 * Ocorrências que já terminaram, de tipos com presença, ainda sem registro.
 * Ordem: mais recentes primeiro.
 */
export function pendingAttendance<O extends { key: string; end: Date; event: { type: string } }>(
  occurrences: O[],
  recorded: Set<string>,
  now: Date
): O[] {
  return occurrences
    .filter((o) => tracksAttendance(o.event.type) && o.end.getTime() <= now.getTime() && !recorded.has(o.key))
    .sort((a, b) => b.end.getTime() - a.end.getTime());
}

/**
 * Presença = realizadas ÷ (realizadas + faltas), em %. Canceladas e
 * remarcadas não contam (não foram falta da família). null sem dados.
 */
export function presenceRate(c: { REALIZADA: number; FALTA: number }): number | null {
  const total = c.REALIZADA + c.FALTA;
  if (total === 0) return null;
  return Math.round((c.REALIZADA / total) * 100);
}

/* ───────────── Textos ───────────── */

const WEEKDAYS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

/** "segunda-feira" (dia local). */
export function weekdayName(d: Date): string {
  return WEEKDAYS[localWeekday(d)];
}

/** "toda segunda-feira" / "todo sábado" (concordância de gênero). */
function everyWeekday(d: Date): string {
  const wd = localWeekday(d);
  return `${wd === 0 || wd === 6 ? "todo" : "toda"} ${WEEKDAYS[wd]}`;
}

/** "na segunda-feira" / "no sábado". */
function onWeekday(d: Date): string {
  const wd = localWeekday(d);
  return `${wd === 0 || wd === 6 ? "no" : "na"} ${WEEKDAYS[wd]}`;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Quando acontece, em uma frase:
 *   "Toda segunda-feira, às 14:00"
 *   "A cada 2 semanas, no sábado, às 09:30"
 *   "Todo mês, no dia 5, o dia todo"
 *   "terça-feira, 6 de outubro, às 14:00" (não repete)
 */
export function recurrenceText(
  ev: { recurrence: string; startsAt: Date; allDay: boolean },
  now: Date = new Date()
): string {
  const at = ev.allDay ? "o dia todo" : `às ${formatTime(ev.startsAt)}`;
  switch (ev.recurrence) {
    case "WEEKLY":
      return `${cap(everyWeekday(ev.startsAt))}, ${at}`;
    case "BIWEEKLY":
      return `A cada 2 semanas, ${onWeekday(ev.startsAt)}, ${at}`;
    case "MONTHLY":
      return `Todo mês, no dia ${Number(toLocalDateInput(ev.startsAt).slice(8, 10))}, ${at}`;
    default: {
      const sameYear = toLocalDateInput(ev.startsAt).slice(0, 4) === toLocalDateInput(now).slice(0, 4);
      const year = sameYear ? "" : ` de ${toLocalDateInput(ev.startsAt).slice(0, 4)}`;
      return `${cap(formatWeekdayLong(ev.startsAt))}${year}, ${at}`;
    }
  }
}

/** Período da série: "Desde 05/10/2026 até 20/12/2026" (vazio quando não repete). */
export function seriesPeriodText(ev: { recurrence: string; startsAt: Date; recurrenceUntil: Date | null }): string {
  if (ev.recurrence === "NONE") return "";
  const since = `Desde ${formatDate(ev.startsAt)}`;
  return ev.recurrenceUntil ? `${since} até ${formatDate(ev.recurrenceUntil)}` : `${since}, sem data para terminar`;
}

/** "14:00 – 14:50" ou "Dia todo". */
export function timeRangeText(start: Date, end: Date, allDay: boolean): string {
  if (allDay) return "Dia todo";
  return `${formatTime(start)} – ${formatTime(end)}`;
}

/** Rótulo do lembrete ("1 hora antes", "Sem lembrete", "45 minutos antes"). */
export function reminderText(min: number | null | undefined): string {
  if (!min || min <= 0) return "Sem lembrete";
  const known = labelOf(REMINDERS, String(min), "");
  if (known) return known;
  if (min % 1440 === 0) return `${min / 1440} dias antes`;
  if (min % 60 === 0) return `${min / 60} horas antes`;
  return `${min} minutos antes`;
}

/** Valor do <select> de lembrete para um remindMin salvo (aproxima valores fora da lista). */
export function reminderValue(min: number | null | undefined): string {
  if (!min || min <= 0) return "0";
  const exact = REMINDERS.find((r) => Number(r.value) === min);
  if (exact) return exact.value;
  const sorted = REMINDERS.filter((r) => r.value !== "0").map((r) => Number(r.value));
  const closest = sorted.reduce((best, v) => (Math.abs(v - min) < Math.abs(best - min) ? v : best), sorted[0]);
  return String(closest);
}

/** Nome curto da criança no calendário do celular: apelido ou primeiro nome. */
export function childShortName(c: { name: string; nickname?: string | null }): string {
  return c.nickname?.trim() || c.name.trim().split(/\s+/)[0] || c.name;
}

/* ───────────── Feed de calendário ───────────── */

/**
 * Origem pública do app a partir dos cabeçalhos do proxy
 * (x-forwarded-proto + host). Devolve null se o host não parecer válido.
 */
export function buildOrigin(proto: string | null | undefined, host: string | null | undefined): string | null {
  const h = host?.split(",")[0]?.trim().toLowerCase();
  if (!h || !/^[a-z0-9.-]+(:\d{1,5})?$/.test(h)) return null;
  const p = proto?.split(",")[0]?.trim().toLowerCase();
  const scheme = p === "http" || p === "https" ? p : h.startsWith("localhost") || h.startsWith("127.0.0.1") ? "http" : "https";
  return `${scheme}://${h}`;
}

/** Links para assinar o feed: https (copiar), webcal (iPhone) e Google Agenda. */
export function feedLinks(origin: string, token: string): { https: string; webcal: string; google: string } {
  const path = `/api/calendario/${encodeURIComponent(token)}.ics`;
  const https = `${origin}${path}`;
  const webcal = https.replace(/^https?:\/\//, "webcal://");
  return { https, webcal, google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}` };
}

/* ───────────── Formulário de compromisso ───────────── */

/** "2026-02-30" → false. */
export function isValidDateKey(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [y, m, d] = date.split("-").map(Number);
  return y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Escolha obrigatória entre opções, com mensagem em português. */
export const requiredChoice = (list: readonly Option[], msg: string) =>
  z.string({ required_error: msg, invalid_type_error: msg }).refine((v) => list.some((o) => o.value === v), msg);

/** Validação do formulário de compromisso (novo/editar). */
export const eventFormSchema = z
  .object({
    title: text(120, "Dê um nome ao compromisso"),
    type: requiredChoice(EVENT_TYPES, "Escolha o tipo do compromisso"),
    childId: z.string().max(64).optional(),
    date: z.string({ required_error: "Informe a data" }).regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data"),
    time: z.string().optional(),
    allDay: checkbox(),
    durationMin: z.coerce
      .number({ invalid_type_error: "Duração inválida" })
      .int("Use minutos inteiros na duração")
      .min(5, "A duração mínima é de 5 minutos")
      .max(720, "A duração máxima é de 12 horas")
      .optional(),
    location: optText(200),
    contactId: z.string().max(64).optional(),
    recurrence: requiredChoice(RECURRENCE, "Escolha se o compromisso se repete"),
    recurrenceUntil: optDateStr(),
    remindMin: requiredChoice(REMINDERS, "Escolha o lembrete").default("60"),
    notes: optText(2000),
  })
  .superRefine((d, ctx) => {
    if (!isValidDateKey(d.date)) {
      ctx.addIssue({ code: "custom", path: ["date"], message: "Confira a data" });
    }
    if (!d.allDay && !(d.time && /^([01]\d|2[0-3]):[0-5]\d$/.test(d.time))) {
      ctx.addIssue({ code: "custom", path: ["time"], message: "Informe a hora (ou marque “Dia inteiro”)" });
    }
    if (d.recurrence !== "NONE" && d.recurrenceUntil) {
      if (!isValidDateKey(d.recurrenceUntil)) {
        ctx.addIssue({ code: "custom", path: ["recurrenceUntil"], message: "Confira a data final da repetição" });
      } else if (d.recurrenceUntil < d.date) {
        ctx.addIssue({
          code: "custom",
          path: ["recurrenceUntil"],
          message: "A data final da repetição precisa ser igual ou depois do primeiro dia",
        });
      }
    }
  });

export type EventFormInput = z.infer<typeof eventFormSchema>;
