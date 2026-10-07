import { describe, expect, it } from "vitest";
import {
  buildOrigin,
  eventFormSchema,
  isValidDateKey,
  childShortName,
  feedLinks,
  occurrenceKey,
  pendingAttendance,
  presenceRate,
  recurrenceText,
  reminderText,
  reminderValue,
  resolveStartKey,
  seriesPeriodText,
  shiftKey,
  timeRangeText,
  tracksAttendance,
  windowRange,
} from "./agenda-view";
import { expandOccurrences } from "./agenda";
import { parseLocalDate, parseLocalDateTime, toLocalDateInput } from "./dates";
import { parseForm } from "./forms";

describe("período da lista", () => {
  it("valida ?inicio", () => {
    expect(resolveStartKey("2026-10-20", "2026-10-06")).toBe("2026-10-20");
    expect(resolveStartKey(undefined, "2026-10-06")).toBe("2026-10-06");
    expect(resolveStartKey(["2026-10-20"], "2026-10-06")).toBe("2026-10-06");
    expect(resolveStartKey("2026-02-30", "2026-10-06")).toBe("2026-10-06");
    expect(resolveStartKey("1990-01-01", "2026-10-06")).toBe("2026-10-06");
    expect(resolveStartKey("amanhã", "2026-10-06")).toBe("2026-10-06");
  });
  it("anda de 2 em 2 semanas em dias locais", () => {
    expect(shiftKey("2026-10-06", 14)).toBe("2026-10-20");
    expect(shiftKey("2026-10-06", -14)).toBe("2026-09-22");
    expect(shiftKey("2026-12-25", 14)).toBe("2027-01-08");
  });
  it("janela começa à meia-noite de Brasília", () => {
    const { from, to } = windowRange("2026-10-06");
    expect(from.toISOString()).toBe("2026-10-06T03:00:00.000Z");
    expect(toLocalDateInput(to)).toBe("2026-10-20");
  });
});

describe("presença", () => {
  const base = {
    id: "e1",
    type: "TERAPIA",
    startsAt: parseLocalDateTime("2026-09-28", "14:00"),
    durationMin: 50,
    allDay: false,
    recurrence: "WEEKLY",
    recurrenceUntil: null,
  };

  it("só tipos com presença", () => {
    expect(tracksAttendance("TERAPIA")).toBe(true);
    expect(tracksAttendance("ESCOLA")).toBe(true);
    expect(tracksAttendance("LAZER")).toBe(false);
  });

  it("pendentes: já terminaram, sem registro, mais recentes primeiro", () => {
    const now = parseLocalDateTime("2026-10-12", "14:30"); // sessão de hoje ainda não terminou
    const occ = expandOccurrences([base, { ...base, id: "lazer", type: "LAZER" }], parseLocalDate("2026-09-22"), now);
    const recorded = new Set([occurrenceKey("e1", parseLocalDateTime("2026-09-28", "14:00"))]);
    const pending = pendingAttendance(occ, recorded, now);
    expect(pending.map((o) => toLocalDateInput(o.start))).toEqual(["2026-10-05"]);
    expect(pending[0].key).toBe(occurrenceKey("e1", parseLocalDateTime("2026-10-05", "14:00")));
  });

  it("taxa de presença ignora canceladas e remarcadas", () => {
    expect(presenceRate({ REALIZADA: 3, FALTA: 1 })).toBe(75);
    expect(presenceRate({ REALIZADA: 2, FALTA: 1 })).toBe(67);
    expect(presenceRate({ REALIZADA: 0, FALTA: 0 })).toBeNull();
  });
});

describe("textos", () => {
  const now = parseLocalDateTime("2026-10-06", "10:00");
  it("repetição em português com concordância", () => {
    const mon = parseLocalDateTime("2026-10-05", "14:00");
    const sat = parseLocalDateTime("2026-10-10", "09:30");
    expect(recurrenceText({ recurrence: "WEEKLY", startsAt: mon, allDay: false })).toBe("Toda segunda-feira, às 14:00");
    expect(recurrenceText({ recurrence: "WEEKLY", startsAt: sat, allDay: false })).toBe("Todo sábado, às 09:30");
    expect(recurrenceText({ recurrence: "BIWEEKLY", startsAt: sat, allDay: false })).toBe("A cada 2 semanas, no sábado, às 09:30");
    expect(recurrenceText({ recurrence: "MONTHLY", startsAt: parseLocalDate("2026-10-05"), allDay: true })).toBe(
      "Todo mês, no dia 5, o dia todo"
    );
    expect(recurrenceText({ recurrence: "NONE", startsAt: mon, allDay: false }, now)).toBe("Segunda-feira, 5 de outubro, às 14:00");
    expect(recurrenceText({ recurrence: "NONE", startsAt: parseLocalDateTime("2027-01-04", "08:00"), allDay: false }, now)).toBe(
      "Segunda-feira, 4 de janeiro de 2027, às 08:00"
    );
  });
  it("período da série", () => {
    const start = parseLocalDateTime("2026-10-05", "14:00");
    expect(seriesPeriodText({ recurrence: "NONE", startsAt: start, recurrenceUntil: null })).toBe("");
    expect(seriesPeriodText({ recurrence: "WEEKLY", startsAt: start, recurrenceUntil: null })).toBe(
      "Desde 05/10/2026, sem data para terminar"
    );
    expect(seriesPeriodText({ recurrence: "WEEKLY", startsAt: start, recurrenceUntil: parseLocalDate("2026-12-18") })).toBe(
      "Desde 05/10/2026 até 18/12/2026"
    );
  });
  it("horário e lembrete", () => {
    const s = parseLocalDateTime("2026-10-05", "14:00");
    expect(timeRangeText(s, new Date(s.getTime() + 50 * 60_000), false)).toBe("14:00 – 14:50");
    expect(timeRangeText(s, s, true)).toBe("Dia todo");
    expect(reminderText(60)).toBe("1 hora antes");
    expect(reminderText(0)).toBe("Sem lembrete");
    expect(reminderText(null)).toBe("Sem lembrete");
    expect(reminderText(45)).toBe("45 minutos antes");
    expect(reminderText(2880)).toBe("2 dias antes");
    expect(reminderValue(60)).toBe("60");
    expect(reminderValue(null)).toBe("0");
    expect(reminderValue(50)).toBe("60");
  });
  it("nome curto da criança", () => {
    expect(childShortName({ name: "Maria Luísa Souza", nickname: null })).toBe("Maria");
    expect(childShortName({ name: "Maria Luísa Souza", nickname: " Malu " })).toBe("Malu");
  });
});

describe("links do feed", () => {
  it("origem a partir dos cabeçalhos", () => {
    expect(buildOrigin("https", "app.exemplo.com")).toBe("https://app.exemplo.com");
    expect(buildOrigin("https,http", "app.exemplo.com, outro")).toBe("https://app.exemplo.com");
    expect(buildOrigin(null, "localhost:3000")).toBe("http://localhost:3000");
    expect(buildOrigin(null, "app.exemplo.com")).toBe("https://app.exemplo.com");
    expect(buildOrigin("javascript", "app.exemplo.com")).toBe("https://app.exemplo.com");
    expect(buildOrigin("https", "evil.com/<script>")).toBeNull();
    expect(buildOrigin("https", null)).toBeNull();
  });
  it("https, webcal e Google Agenda", () => {
    const l = feedLinks("https://app.exemplo.com", "TOKEN_abc-123");
    expect(l.https).toBe("https://app.exemplo.com/api/calendario/TOKEN_abc-123.ics");
    expect(l.webcal).toBe("webcal://app.exemplo.com/api/calendario/TOKEN_abc-123.ics");
    expect(l.google).toBe(
      "https://calendar.google.com/calendar/r?cid=" + encodeURIComponent("webcal://app.exemplo.com/api/calendario/TOKEN_abc-123.ics")
    );
  });
});

describe("formulário de compromisso", () => {
  const fd = (over: Record<string, string> = {}) => {
    const f = new FormData();
    const base: Record<string, string> = {
      title: "Fono com a Ana",
      type: "TERAPIA",
      childId: "c1",
      date: "2026-10-05",
      time: "14:00",
      durationMin: "50",
      recurrence: "WEEKLY",
      remindMin: "60",
      ...over,
    };
    for (const [k, v] of Object.entries(base)) f.set(k, v);
    return f;
  };
  const parse = (f: FormData) => parseForm(eventFormSchema, f);

  it("aceita um compromisso completo", () => {
    const r = parse(fd({ recurrenceUntil: "2026-12-18", location: "Clínica", notes: "levar relatório" }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.allDay).toBe(false);
      expect(r.data.durationMin).toBe(50);
      expect(r.data.recurrenceUntil).toBe("2026-12-18");
    }
  });
  it("exige hora, a não ser no dia inteiro", () => {
    const sem = parse(fd({ time: "" }));
    expect(sem.ok).toBe(false);
    if (!sem.ok) expect(sem.error).toMatch(/hora/i);
    const diaTodo = fd({ time: "" });
    diaTodo.set("allDay", "on");
    expect(parse(diaTodo).ok).toBe(true);
    expect(parse(fd({ time: "25:00" })).ok).toBe(false);
  });
  it("valida título, tipo, data, duração e fim da repetição", () => {
    expect(parse(fd({ title: "  " })).ok).toBe(false);
    const tipo = parse(fd({ type: "QUALQUER" }));
    expect(!tipo.ok && tipo.error).toBe("Escolha o tipo do compromisso");
    expect(parse(fd({ date: "2026-02-30" })).ok).toBe(false);
    expect(parse(fd({ durationMin: "2" })).ok).toBe(false);
    expect(parse(fd({ durationMin: "abc" })).ok).toBe(false);
    const fim = parse(fd({ recurrenceUntil: "2026-10-01" }));
    expect(!fim.ok && fim.error).toMatch(/depois do primeiro dia/);
    // sem repetição, a data final é ignorada
    expect(parse(fd({ recurrence: "NONE", recurrenceUntil: "2026-10-01" })).ok).toBe(true);
  });
  it("lembrete padrão de 1 hora e só valores da lista", () => {
    const f = fd();
    f.delete("remindMin");
    const r = parse(f);
    expect(r.ok && r.data.remindMin).toBe("60");
    expect(parse(fd({ remindMin: "7" })).ok).toBe(false);
  });
  it("datas válidas", () => {
    expect(isValidDateKey("2028-02-29")).toBe(true);
    expect(isValidDateKey("2026-02-29")).toBe(false);
    expect(isValidDateKey("2026-13-01")).toBe(false);
    expect(isValidDateKey("26-10-01")).toBe(false);
  });
});
