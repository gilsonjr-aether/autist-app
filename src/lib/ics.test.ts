import { describe, expect, it } from "vitest";
import {
  buildIcs,
  buildRrule,
  escapeText,
  eventDescription,
  eventSummary,
  foldLine,
  formatUtc,
  isStrongCalendarToken,
  normalizeFeedToken,
  type IcsEvent,
} from "./ics";
import { parseLocalDate, parseLocalDateTime } from "./dates";

const NOW = new Date("2026-10-06T12:00:00Z");

const ev = (over: Partial<IcsEvent> = {}): IcsEvent => ({
  id: "ev1",
  title: "Fono com a Ana",
  type: "TERAPIA",
  startsAt: parseLocalDateTime("2026-10-05", "14:00"), // 17:00 UTC
  durationMin: 50,
  allDay: false,
  location: null,
  recurrence: "NONE",
  recurrenceUntil: null,
  remindMin: 60,
  childName: "Lia",
  contactName: null,
  contactKind: null,
  ...over,
});

/** Desfaz a dobra (RFC 5545 §3.1) e devolve as linhas lógicas. */
function unfold(ics: string): string[] {
  return ics.replace(/\r\n[ \t]/g, "").split("\r\n").filter(Boolean);
}

function veventsOf(ics: string): string[][] {
  const out: string[][] = [];
  let cur: string[] | null = null;
  for (const line of unfold(ics)) {
    if (line === "BEGIN:VEVENT") cur = [];
    else if (line === "END:VEVENT" && cur) {
      out.push(cur);
      cur = null;
    } else if (cur) cur.push(line);
  }
  return out;
}

describe("escapeText", () => {
  it("escapa barra invertida, ponto e vírgula, vírgula e quebras de linha", () => {
    expect(escapeText("a\\b;c,d")).toBe("a\\\\b\\;c\\,d");
    expect(escapeText("linha 1\nlinha 2\r\nlinha 3\rfim")).toBe("linha 1\\nlinha 2\\nlinha 3\\nfim");
  });
  it("escapa a barra antes dos outros (sem escape duplo)", () => {
    expect(escapeText("\\;")).toBe("\\\\\\;");
  });
  it("remove caracteres de controle", () => {
    expect(escapeText("a\u0000b\u0007c")).toBe("abc");
  });
  it("mantém acentos e emoji", () => {
    expect(escapeText("🧩 Avaliação")).toBe("🧩 Avaliação");
  });
});

describe("foldLine", () => {
  const bytes = (s: string) => new TextEncoder().encode(s).length;

  it("não mexe em linhas curtas", () => {
    expect(foldLine("SUMMARY:curto")).toBe("SUMMARY:curto");
    const exact = "X".repeat(75);
    expect(foldLine(exact)).toBe(exact);
  });
  it("dobra em no máximo 75 octetos, com espaço na continuação", () => {
    const line = "DESCRIPTION:" + "a".repeat(200);
    const folded = foldLine(line);
    const parts = folded.split("\r\n");
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(bytes(p)).toBeLessThanOrEqual(75);
    for (const p of parts.slice(1)) expect(p.startsWith(" ")).toBe(true);
    expect(folded.replace(/\r\n /g, "")).toBe(line);
  });
  it("conta octetos UTF-8 e nunca corta um caractere ao meio", () => {
    const line = "SUMMARY:" + "ção🧩".repeat(40);
    const folded = foldLine(line);
    const parts = folded.split("\r\n");
    for (const p of parts) {
      expect(bytes(p)).toBeLessThanOrEqual(75);
      // um corte no meio de um caractere geraria U+FFFD ao recodificar
      expect(new TextDecoder("utf-8", { fatal: true }).decode(new TextEncoder().encode(p))).toBe(p);
      expect(p).not.toMatch(/[\uD800-\uDBFF]$/); // sem surrogate solto no fim
    }
    expect(folded.replace(/\r\n /g, "")).toBe(line);
  });
});

describe("buildRrule", () => {
  it("semanal, quinzenal e mensal", () => {
    expect(buildRrule({ recurrence: "WEEKLY", recurrenceUntil: null, allDay: false })).toBe("RRULE:FREQ=WEEKLY");
    expect(buildRrule({ recurrence: "BIWEEKLY", recurrenceUntil: null, allDay: false })).toBe("RRULE:FREQ=WEEKLY;INTERVAL=2");
    expect(buildRrule({ recurrence: "MONTHLY", recurrenceUntil: null, allDay: false })).toBe("RRULE:FREQ=MONTHLY");
    expect(buildRrule({ recurrence: "NONE", recurrenceUntil: null, allDay: false })).toBeNull();
  });
  it("UNTIL em UTC no fim do dia local (inclui o último dia)", () => {
    const r = buildRrule({ recurrence: "WEEKLY", recurrenceUntil: parseLocalDate("2026-12-18"), allDay: false });
    // 18/12 23:59:59 em Brasília = 19/12 02:59:59 UTC
    expect(r).toBe("RRULE:FREQ=WEEKLY;UNTIL=20261219T025959Z");
  });
  it("UNTIL como DATE para dia inteiro", () => {
    const r = buildRrule({ recurrence: "MONTHLY", recurrenceUntil: parseLocalDate("2027-03-10"), allDay: true });
    expect(r).toBe("RRULE:FREQ=MONTHLY;UNTIL=20270310");
  });
});

describe("buildIcs", () => {
  it("estrutura do calendário com CRLF e nome Caminho Azul", () => {
    const ics = buildIcs([ev()], { now: NOW });
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).not.toMatch(/[^\r]\n/); // nenhuma quebra sem CR
    const lines = unfold(ics);
    expect(lines).toContain("VERSION:2.0");
    expect(lines).toContain("X-WR-CALNAME:Caminho Azul");
    expect(lines.some((l) => l.startsWith("PRODID:"))).toBe(true);
    for (const raw of ics.split("\r\n")) expect(new TextEncoder().encode(raw).length).toBeLessThanOrEqual(75);
  });

  it("evento com horário: UID, DTSTAMP e datas em UTC", () => {
    const [v] = veventsOf(buildIcs([ev()], { now: NOW }));
    expect(v).toContain("UID:ev1@caminhoazul");
    expect(v).toContain(`DTSTAMP:${formatUtc(NOW)}`);
    expect(v).toContain("DTSTART:20261005T170000Z");
    expect(v).toContain("DTEND:20261005T175000Z");
    expect(v.some((l) => l.startsWith("RRULE"))).toBe(false);
  });

  it("duração padrão de 60 minutos", () => {
    const [v] = veventsOf(buildIcs([ev({ durationMin: null })], { now: NOW }));
    expect(v).toContain("DTEND:20261005T180000Z");
  });

  it("dia inteiro usa VALUE=DATE e termina no dia seguinte", () => {
    const [v] = veventsOf(buildIcs([ev({ allDay: true, startsAt: parseLocalDate("2026-10-31") })], { now: NOW }));
    expect(v).toContain("DTSTART;VALUE=DATE:20261031");
    expect(v).toContain("DTEND;VALUE=DATE:20261101");
  });

  it("RRULE semanal com UNTIL e quinzenal", () => {
    const ics = buildIcs(
      [
        ev({ id: "a", recurrence: "WEEKLY", recurrenceUntil: parseLocalDate("2026-12-18") }),
        ev({ id: "b", recurrence: "BIWEEKLY" }),
      ],
      { now: NOW }
    );
    const [a, b] = veventsOf(ics);
    expect(a).toContain("RRULE:FREQ=WEEKLY;UNTIL=20261219T025959Z");
    expect(b).toContain("RRULE:FREQ=WEEKLY;INTERVAL=2");
  });

  it("alarme com TRIGGER em minutos só quando remindMin > 0", () => {
    const [withAlarm, noAlarm, nullAlarm] = veventsOf(
      buildIcs([ev({ id: "a", remindMin: 1440 }), ev({ id: "b", remindMin: 0 }), ev({ id: "c", remindMin: null })], { now: NOW })
    );
    expect(withAlarm).toContain("BEGIN:VALARM");
    expect(withAlarm).toContain("TRIGGER:-PT1440M");
    expect(withAlarm).toContain("ACTION:DISPLAY");
    expect(noAlarm).not.toContain("BEGIN:VALARM");
    expect(nullAlarm).not.toContain("BEGIN:VALARM");
  });

  it("SUMMARY com emoji do tipo, título e criança; família sem criança", () => {
    expect(eventSummary({ type: "TERAPIA", title: "Fono", childName: "Lia" })).toBe("🧩 Fono · Lia");
    expect(eventSummary({ type: "ESCOLA", title: "Reunião", childName: null })).toBe("🏫 Reunião");
    const [v] = veventsOf(buildIcs([ev({ title: "Fono, sala 3; bloco B" })], { now: NOW }));
    expect(v).toContain("SUMMARY:🧩 Fono\\, sala 3\\; bloco B · Lia");
  });

  it("LOCATION escapado e DESCRIPTION só com tipo e profissional", () => {
    const [v] = veventsOf(
      buildIcs([ev({ location: "Clínica Sol, sala 2", contactName: "Ana Souza", contactKind: "FONO" })], { now: NOW })
    );
    expect(v).toContain("LOCATION:Clínica Sol\\, sala 2");
    expect(v).toContain("DESCRIPTION:Terapia\\nProfissional: Ana Souza (Fonoaudiólogo(a))");
    expect(eventDescription({ type: "CONSULTA", contactName: null, contactKind: null })).toBe("Consulta");
  });

  it("nunca leva campos que não estão no tipo (ex.: observações)", () => {
    const withNotes = { ...ev(), notes: "SEGREDO-CIFRADO" } as IcsEvent & { notes: string };
    expect(buildIcs([withNotes], { now: NOW })).not.toContain("SEGREDO");
  });

  it("URL do app quando há origem", () => {
    const [v] = veventsOf(buildIcs([ev()], { now: NOW, baseUrl: "https://app.exemplo.com/" }));
    expect(v).toContain("URL:https://app.exemplo.com/agenda/ev1");
  });

  it("ocorrências canceladas viram EXDATE; único cancelado sai do feed", () => {
    const start = parseLocalDateTime("2026-10-05", "14:00");
    const skipped = new Date(start.getTime() + 7 * 24 * 3600_000);
    const ics = buildIcs(
      [
        ev({ id: "rec", recurrence: "WEEKLY", skipped: [skipped, skipped] }),
        ev({ id: "single", skipped: [start] }),
      ],
      { now: NOW }
    );
    const vs = veventsOf(ics);
    expect(vs).toHaveLength(1);
    expect(vs[0]).toContain("EXDATE:20261012T170000Z");
  });

  it("série que terminou antes de começar fica fora", () => {
    const ics = buildIcs([ev({ recurrence: "WEEKLY", recurrenceUntil: parseLocalDate("2026-10-01") })], { now: NOW });
    expect(veventsOf(ics)).toHaveLength(0);
  });

  it("mensal depois das 21h usa o fuso de Brasília (VTIMEZONE)", () => {
    const late = ev({ recurrence: "MONTHLY", startsAt: parseLocalDateTime("2026-10-31", "21:30") });
    const ics = buildIcs([late], { now: NOW });
    const lines = unfold(ics);
    expect(lines).toContain("BEGIN:VTIMEZONE");
    const [v] = veventsOf(ics);
    expect(v).toContain("DTSTART;TZID=America/Sao_Paulo:20261031T213000");
    expect(v).toContain("RRULE:FREQ=MONTHLY");
    // eventos comuns continuam em UTC e sem VTIMEZONE
    expect(unfold(buildIcs([ev({ recurrence: "MONTHLY" })], { now: NOW }))).not.toContain("BEGIN:VTIMEZONE");
  });

  it("calendário vazio continua válido", () => {
    expect(unfold(buildIcs([], { now: NOW }))).toEqual(expect.arrayContaining(["BEGIN:VCALENDAR", "END:VCALENDAR"]));
  });
});

describe("token do feed", () => {
  it("aceita só tokens fortes (randomToken), com ou sem .ics", () => {
    const strong = "Ab3_-".repeat(7).slice(0, 32);
    expect(isStrongCalendarToken(strong)).toBe(true);
    expect(normalizeFeedToken(strong)).toBe(strong);
    expect(normalizeFeedToken(`${strong}.ics`)).toBe(strong);
    expect(normalizeFeedToken("curto")).toBeNull();
    expect(normalizeFeedToken("cm1abcdefghijklmnopqrstuv")).toBeNull(); // cuid padrão (25)
    expect(normalizeFeedToken(`${strong}/../x`)).toBeNull();
    expect(normalizeFeedToken(undefined)).toBeNull();
  });
});
