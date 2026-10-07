/*
 * Feed de calendário (.ics, RFC 5545) para assinar no iPhone / Google Agenda.
 * Função pura: recebe os eventos já filtrados pela família e devolve o texto.
 *
 * Privacidade: o feed é acessado por um link secreto, sem login. Por isso
 * ele leva só título, tipo, horário, local e profissional. As observações
 * (cifradas) NUNCA entram aqui — nem há campo para elas em IcsEvent.
 */

import { DAY_MS, parseLocalDate, toLocalDateInput, toLocalTimeInput } from "./dates";
import { CONTACT_KINDS, EVENT_TYPES, labelOf, optionOf } from "./constants";

export type IcsEvent = {
  id: string;
  title: string;
  type: string;
  startsAt: Date;
  durationMin: number | null;
  allDay: boolean;
  location: string | null;
  recurrence: string; // NONE | WEEKLY | BIWEEKLY | MONTHLY
  recurrenceUntil: Date | null;
  remindMin: number | null;
  /** Nome curto da criança (apelido ou primeiro nome); null = compromisso da família. */
  childName?: string | null;
  contactName?: string | null;
  contactKind?: string | null;
  updatedAt?: Date | null;
  /** Ocorrências marcadas como canceladas/remarcadas: saem do calendário do celular. */
  skipped?: Date[];
};

export type IcsOptions = {
  now?: Date;
  calName?: string;
  /** Origem do app (https://…) para o link "abrir no app" de cada compromisso. */
  baseUrl?: string | null;
};

export const ICS_TZID = "America/Sao_Paulo";
const DEFAULT_DURATION_MIN = 60;
const MAX_LINE_OCTETS = 75;

/* ───────────── Texto ───────────── */

/** Escapa um valor TEXT (RFC 5545 §3.3.11): \ ; , e quebras de linha. */
export function escapeText(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

const encoder = new TextEncoder();
const octets = (s: string) => encoder.encode(s).length;

/**
 * Dobra uma linha de conteúdo em pedaços de no máximo 75 octetos (§3.1).
 * Continuações começam com um espaço. Nunca corta um caractere UTF-8 ao meio.
 */
export function foldLine(line: string): string {
  if (octets(line) <= MAX_LINE_OCTETS) return line;
  const parts: string[] = [];
  let current = "";
  let size = 0;
  let limit = MAX_LINE_OCTETS;
  for (const ch of line) {
    const n = octets(ch);
    if (size + n > limit) {
      parts.push(current);
      current = "";
      size = 0;
      limit = MAX_LINE_OCTETS - 1; // o espaço inicial conta
    }
    current += ch;
    size += n;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/* ───────────── Datas ───────────── */

/** 2026-10-05T17:00:00.000Z → 20261005T170000Z */
export function formatUtc(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

/** Data local (Brasília) → 20261005 */
export function formatLocalDate(d: Date): string {
  return toLocalDateInput(d).replace(/-/g, "");
}

/** Data e hora locais (Brasília), sem fuso → 20261005T140000 */
function formatLocalDateTime(d: Date): string {
  return `${formatLocalDate(d)}T${toLocalTimeInput(d).replace(":", "")}00`;
}

/** Fim (23:59:59 de Brasília) do dia local de `d`. */
function endOfLocalDay(d: Date): Date {
  return new Date(parseLocalDate(toLocalDateInput(d)).getTime() + DAY_MS - 1000);
}

/**
 * Mensal com horário depois das 21h: em UTC já é o dia seguinte, e a regra
 * mensal calculada em UTC cairia no dia errado. Nesses casos o evento usa
 * TZID de Brasília (com VTIMEZONE) em vez de UTC.
 */
function needsLocalZone(ev: IcsEvent): boolean {
  return !ev.allDay && ev.recurrence === "MONTHLY" && toLocalDateInput(ev.startsAt) !== ev.startsAt.toISOString().slice(0, 10);
}

/* ───────────── Regras ───────────── */

const FREQ: Record<string, string> = {
  WEEKLY: "FREQ=WEEKLY",
  BIWEEKLY: "FREQ=WEEKLY;INTERVAL=2",
  MONTHLY: "FREQ=MONTHLY",
};

/** "RRULE:FREQ=WEEKLY;UNTIL=…" ou null quando não repete. */
export function buildRrule(ev: Pick<IcsEvent, "recurrence" | "recurrenceUntil" | "allDay">): string | null {
  const freq = FREQ[ev.recurrence];
  if (!freq) return null;
  if (!ev.recurrenceUntil) return `RRULE:${freq}`;
  const until = ev.allDay ? formatLocalDate(ev.recurrenceUntil) : formatUtc(endOfLocalDay(ev.recurrenceUntil));
  return `RRULE:${freq};UNTIL=${until}`;
}

function isRecurring(ev: IcsEvent): boolean {
  return Boolean(FREQ[ev.recurrence]);
}

/** Série que terminou antes de começar não gera nenhuma data no app; fica fora do feed também. */
function isEmptySeries(ev: IcsEvent): boolean {
  return isRecurring(ev) && ev.recurrenceUntil !== null && endOfLocalDay(ev.recurrenceUntil).getTime() < ev.startsAt.getTime();
}

/** Compromisso único marcado como cancelado/remarcado sai do calendário do celular. */
function isCancelledSingle(ev: IcsEvent): boolean {
  return !isRecurring(ev) && (ev.skipped ?? []).some((d) => d.getTime() === ev.startsAt.getTime());
}

/** Título que aparece no celular: "🧩 Fono · Lia". */
export function eventSummary(ev: Pick<IcsEvent, "type" | "title" | "childName">): string {
  const emoji = optionOf(EVENT_TYPES, ev.type)?.emoji ?? "📌";
  return `${emoji} ${ev.title}${ev.childName ? ` · ${ev.childName}` : ""}`;
}

/** Descrição: só o tipo e o profissional. Nunca as observações. */
export function eventDescription(ev: Pick<IcsEvent, "type" | "contactName" | "contactKind">): string {
  const lines = [labelOf(EVENT_TYPES, ev.type, "Compromisso")];
  if (ev.contactName) {
    const kind = ev.contactKind ? optionOf(CONTACT_KINDS, ev.contactKind)?.label : undefined;
    lines.push(`Profissional: ${ev.contactName}${kind ? ` (${kind})` : ""}`);
  }
  return lines.join("\n");
}

function vevent(ev: IcsEvent, stamp: string, baseUrl: string | null): string[] {
  const out = ["BEGIN:VEVENT", `UID:${ev.id}@caminhoazul`, `DTSTAMP:${stamp}`];
  if (ev.updatedAt) out.push(`LAST-MODIFIED:${formatUtc(ev.updatedAt)}`);

  const local = needsLocalZone(ev);
  const durationMin = ev.durationMin && ev.durationMin > 0 ? ev.durationMin : DEFAULT_DURATION_MIN;
  if (ev.allDay) {
    out.push(`DTSTART;VALUE=DATE:${formatLocalDate(ev.startsAt)}`);
    out.push(`DTEND;VALUE=DATE:${formatLocalDate(new Date(ev.startsAt.getTime() + DAY_MS))}`);
  } else if (local) {
    out.push(`DTSTART;TZID=${ICS_TZID}:${formatLocalDateTime(ev.startsAt)}`);
    out.push(`DTEND;TZID=${ICS_TZID}:${formatLocalDateTime(new Date(ev.startsAt.getTime() + durationMin * 60_000))}`);
  } else {
    out.push(`DTSTART:${formatUtc(ev.startsAt)}`);
    out.push(`DTEND:${formatUtc(new Date(ev.startsAt.getTime() + durationMin * 60_000))}`);
  }

  const rule = buildRrule(ev);
  if (rule) {
    out.push(rule);
    const skipped = [...new Set((ev.skipped ?? []).map((d) => d.getTime()))].sort((a, b) => a - b).map((t) => new Date(t));
    if (skipped.length) {
      if (ev.allDay) out.push(`EXDATE;VALUE=DATE:${skipped.map(formatLocalDate).join(",")}`);
      else if (local) out.push(`EXDATE;TZID=${ICS_TZID}:${skipped.map(formatLocalDateTime).join(",")}`);
      else out.push(`EXDATE:${skipped.map(formatUtc).join(",")}`);
    }
  }

  const summary = eventSummary(ev);
  out.push(`SUMMARY:${escapeText(summary)}`);
  if (ev.location?.trim()) out.push(`LOCATION:${escapeText(ev.location.trim())}`);
  out.push(`DESCRIPTION:${escapeText(eventDescription(ev))}`);
  out.push(`CATEGORIES:${escapeText(labelOf(EVENT_TYPES, ev.type, "Compromisso"))}`);
  if (baseUrl) out.push(`URL:${baseUrl}/agenda/${encodeURIComponent(ev.id)}`);
  out.push("TRANSP:OPAQUE");

  if (ev.remindMin && ev.remindMin > 0) {
    out.push(
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeText(summary)}`,
      `TRIGGER:-PT${Math.round(ev.remindMin)}M`,
      "END:VALARM"
    );
  }
  out.push("END:VEVENT");
  return out;
}

const VTIMEZONE = [
  "BEGIN:VTIMEZONE",
  `TZID:${ICS_TZID}`,
  `X-LIC-LOCATION:${ICS_TZID}`,
  "BEGIN:STANDARD",
  "TZOFFSETFROM:-0300",
  "TZOFFSETTO:-0300",
  "TZNAME:-03",
  "DTSTART:19700101T000000",
  "END:STANDARD",
  "END:VTIMEZONE",
];

/** Monta o arquivo .ics completo (linhas com CRLF e dobradas em 75 octetos). */
export function buildIcs(events: IcsEvent[], opts: IcsOptions = {}): string {
  const stamp = formatUtc(opts.now ?? new Date());
  const name = escapeText(opts.calName ?? "Caminho Azul");
  const baseUrl = opts.baseUrl ? opts.baseUrl.replace(/\/+$/, "") : null;
  const visible = events.filter((ev) => !isEmptySeries(ev) && !isCancelledSingle(ev));

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Caminho Azul//Agenda da familia//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${name}`,
    `NAME:${name}`,
    "X-WR-CALDESC:Terapias\\, consultas e escola",
    `X-WR-TIMEZONE:${ICS_TZID}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];
  if (visible.some(needsLocalZone)) lines.push(...VTIMEZONE);
  for (const ev of visible) lines.push(...vevent(ev, stamp, baseUrl));
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

/* ───────────── Token do feed ───────────── */

/**
 * Token forte = gerado por randomToken() (24 bytes → 32 caracteres base64url).
 * O valor padrão antigo (cuid) é previsível demais para ser a única proteção
 * de um link público, então não é aceito pelo feed.
 */
export function isStrongCalendarToken(token: string | null | undefined): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{32,128}$/.test(token);
}

/** Aceita o token com ou sem ".ics" no final; devolve null se inválido. */
export function normalizeFeedToken(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const token = raw.trim().replace(/\.ics$/i, "");
  return isStrongCalendarToken(token) ? token : null;
}
