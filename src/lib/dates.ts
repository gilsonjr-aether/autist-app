/*
 * Datas no fuso de Brasília. O servidor (Vercel) roda em UTC, então TODA
 * conversão entre o que a família digita/vê e o que vai para o banco passa
 * por aqui. Brasília não tem horário de verão desde 2019: UTC−03:00 fixo.
 */

export const APP_TZ = "America/Sao_Paulo";
const OFFSET = "-03:00";
const OFFSET_MS = 3 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;

/** "2026-10-06" + "14:30" (hora de Brasília) → Date em UTC. */
export function parseLocalDateTime(date: string, time?: string | null): Date {
  const t = time && /^\d{2}:\d{2}$/.test(time) ? time : "00:00";
  const d = new Date(`${date}T${t}:00${OFFSET}`);
  if (Number.isNaN(d.getTime())) throw new Error("Data inválida");
  return d;
}

/** "2026-10-06" → Date do início desse dia em Brasília. */
export function parseLocalDate(date: string): Date {
  return parseLocalDateTime(date, "00:00");
}

/** Date → "YYYY-MM-DD" no fuso de Brasília (para <input type="date"> e chaves de dia). */
export function toLocalDateInput(d: Date): string {
  const local = new Date(d.getTime() - OFFSET_MS);
  return local.toISOString().slice(0, 10);
}

/** Date → "HH:MM" no fuso de Brasília. */
export function toLocalTimeInput(d: Date): string {
  const local = new Date(d.getTime() - OFFSET_MS);
  return local.toISOString().slice(11, 16);
}

/** Chave do dia local (igual a toLocalDateInput). */
export const dayKey = toLocalDateInput;

/** Início (00:00 de Brasília) do dia que contém `d`. */
export function startOfLocalDay(d: Date): Date {
  return parseLocalDate(toLocalDateInput(d));
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY_MS);
}

/** Hoje (data local) como "YYYY-MM-DD". */
export function todayKey(now: Date = new Date()): string {
  return toLocalDateInput(now);
}

/** Dia da semana local (0 = domingo). */
export function localWeekday(d: Date): number {
  return new Date(d.getTime() - OFFSET_MS).getUTCDay();
}

/** Hora local (0..23). */
export function localHour(d: Date): number {
  return new Date(d.getTime() - OFFSET_MS).getUTCHours();
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const k = JSON.stringify(opts);
  let f = fmtCache.get(k);
  if (!f) {
    f = new Intl.DateTimeFormat("pt-BR", { timeZone: APP_TZ, ...opts });
    fmtCache.set(k, f);
  }
  return f;
}

/** 06/10/2026 */
export function formatDate(d: Date): string {
  return fmt({ day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
}

/** 06/10 */
export function formatDayMonth(d: Date): string {
  return fmt({ day: "2-digit", month: "2-digit" }).format(d);
}

/** 14:30 */
export function formatTime(d: Date): string {
  return fmt({ hour: "2-digit", minute: "2-digit" }).format(d);
}

/** 06/10/2026 14:30 */
export function formatDateTime(d: Date): string {
  return `${formatDate(d)} ${formatTime(d)}`;
}

/** ter., 6 de out. */
export function formatWeekdayShort(d: Date): string {
  return fmt({ weekday: "short", day: "numeric", month: "short" }).format(d);
}

/** terça-feira, 6 de outubro */
export function formatWeekdayLong(d: Date): string {
  return fmt({ weekday: "long", day: "numeric", month: "long" }).format(d);
}

/** "Hoje", "Ontem", "Amanhã" ou "ter., 6 de out." */
export function relativeDayLabel(d: Date, now: Date = new Date()): string {
  const diff = Math.round(
    (parseLocalDate(toLocalDateInput(d)).getTime() - parseLocalDate(toLocalDateInput(now)).getTime()) / DAY_MS
  );
  if (diff === 0) return "Hoje";
  if (diff === -1) return "Ontem";
  if (diff === 1) return "Amanhã";
  return formatWeekdayShort(d);
}

/** Idade em texto: "3 anos e 2 meses", "11 meses". */
export function ageLabel(birth: Date, now: Date = new Date()): string {
  const b = toLocalDateInput(birth).split("-").map(Number);
  const n = toLocalDateInput(now).split("-").map(Number);
  let months = (n[0] - b[0]) * 12 + (n[1] - b[1]);
  if (n[2] < b[2]) months -= 1;
  if (months < 0) return "";
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return `${rest} ${rest === 1 ? "mês" : "meses"}`;
  const y = `${years} ${years === 1 ? "ano" : "anos"}`;
  return rest ? `${y} e ${rest} ${rest === 1 ? "mês" : "meses"}` : y;
}

/** Idade em meses completos (para sinais de alerta por faixa etária). */
export function ageInMonths(birth: Date, now: Date = new Date()): number {
  const b = toLocalDateInput(birth).split("-").map(Number);
  const n = toLocalDateInput(now).split("-").map(Number);
  let months = (n[0] - b[0]) * 12 + (n[1] - b[1]);
  if (n[2] < b[2]) months -= 1;
  return Math.max(0, months);
}

/** Duração em minutos → "1h20", "45 min". */
export function formatDuration(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}
