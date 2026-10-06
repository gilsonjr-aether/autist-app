import { describe, expect, it } from "vitest";
import { addMonthsLocal, attendanceCounts, expandOccurrences, groupByDay } from "./agenda";
import { parseLocalDateTime, toLocalDateInput, toLocalTimeInput } from "./dates";

const ev = (over: Partial<Parameters<typeof expandOccurrences>[0][number]> = {}) => ({
  id: "e1",
  startsAt: parseLocalDateTime("2026-10-05", "14:00"), // segunda
  durationMin: 50,
  allDay: false,
  recurrence: "NONE",
  recurrenceUntil: null,
  deletedAt: null,
  ...over,
});

describe("expandOccurrences", () => {
  const from = parseLocalDateTime("2026-10-01");
  const to = parseLocalDateTime("2026-11-01");

  it("evento único dentro e fora do intervalo", () => {
    expect(expandOccurrences([ev()], from, to)).toHaveLength(1);
    expect(expandOccurrences([ev({ startsAt: parseLocalDateTime("2026-11-02", "10:00") })], from, to)).toHaveLength(0);
  });
  it("semanal mantém o horário local e respeita o fim", () => {
    const occ = expandOccurrences([ev({ recurrence: "WEEKLY" })], from, to);
    expect(occ.map((o) => toLocalDateInput(o.start))).toEqual(["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26"]);
    expect(occ.every((o) => toLocalTimeInput(o.start) === "14:00")).toBe(true);
    expect(occ[0].end.getTime() - occ[0].start.getTime()).toBe(50 * 60_000);
    const limited = expandOccurrences([ev({ recurrence: "WEEKLY", recurrenceUntil: parseLocalDateTime("2026-10-12") })], from, to);
    expect(limited).toHaveLength(2); // inclui o próprio dia final
  });
  it("semanal começando antes do intervalo", () => {
    const occ = expandOccurrences([ev({ recurrence: "WEEKLY", startsAt: parseLocalDateTime("2026-01-05", "09:00") })], from, to);
    expect(occ.map((o) => toLocalDateInput(o.start))).toEqual(["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26"]);
  });
  it("quinzenal", () => {
    const occ = expandOccurrences([ev({ recurrence: "BIWEEKLY" })], from, to);
    expect(occ.map((o) => toLocalDateInput(o.start))).toEqual(["2026-10-05", "2026-10-19"]);
  });
  it("mensal pula meses sem o dia", () => {
    const start = parseLocalDateTime("2026-01-31", "08:00");
    const occ = expandOccurrences([ev({ recurrence: "MONTHLY", startsAt: start })], parseLocalDateTime("2026-01-01"), parseLocalDateTime("2026-06-01"));
    expect(occ.map((o) => toLocalDateInput(o.start))).toEqual(["2026-01-31", "2026-03-31", "2026-05-31"]);
    expect(addMonthsLocal(start, 1)).toBeNull();
  });
  it("ignora apagados e ordena", () => {
    const a = ev({ id: "a", startsAt: parseLocalDateTime("2026-10-10", "09:00") });
    const b = ev({ id: "b", startsAt: parseLocalDateTime("2026-10-03", "09:00") });
    const c = ev({ id: "c", deletedAt: new Date() });
    expect(expandOccurrences([a, b, c], from, to).map((o) => o.event.id)).toEqual(["b", "a"]);
  });
  it("agrupa por dia e conta presença", () => {
    const occ = expandOccurrences([ev({ recurrence: "WEEKLY" }), ev({ id: "x", startsAt: parseLocalDateTime("2026-10-05", "08:00") })], from, to);
    const g = groupByDay(occ);
    expect(g[0].day).toBe("2026-10-05");
    expect(g[0].items.map((o) => o.event.id)).toEqual(["x", "e1"]);
    expect(attendanceCounts([{ status: "REALIZADA" }, { status: "FALTA" }, { status: "REALIZADA" }])).toMatchObject({ REALIZADA: 2, FALTA: 1 });
  });
});
