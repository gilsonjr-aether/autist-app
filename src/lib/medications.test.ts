import { describe, expect, it } from "vitest";
import { parseLocalDate, parseLocalDateTime } from "./dates";
import {
  adherence,
  adherenceTone,
  clampFromKey,
  datesOnResume,
  dayKeysBetween,
  doseHistory,
  dosesForDay,
  endDateOnStop,
  isOngoing,
  isRealSlot,
  isScheduledOn,
  normalizeTime,
  slotState,
  slotsForDay,
  sortTimes,
  timesLabel,
  type MedicationLike,
} from "./medications";

const med = (over: Partial<MedicationLike> = {}): MedicationLike => ({
  id: "m1",
  times: ["20:00", "08:00"],
  active: true,
  startDate: null,
  endDate: null,
  ...over,
});

const dose = (medicationId: string, day: string, time: string, status: string) => ({
  medicationId,
  scheduledAt: parseLocalDateTime(day, time),
  status,
});

describe("horários", () => {
  it("normaliza HH:MM", () => {
    expect(normalizeTime("8:00")).toBe("08:00");
    expect(normalizeTime("08:05:00")).toBe("08:05");
    expect(normalizeTime(" 21:30 ")).toBe("21:30");
    expect(normalizeTime("24:00")).toBeNull();
    expect(normalizeTime("12:60")).toBeNull();
    expect(normalizeTime("meio-dia")).toBeNull();
  });
  it("ordena e tira repetidos", () => {
    expect(sortTimes(["20:00", "8:00", "08:00", "xx"])).toEqual(["08:00", "20:00"]);
    expect(timesLabel(["20:00", "08:00"])).toBe("08:00 · 20:00");
    expect(timesLabel([])).toBe("Sem horário fixo");
  });
});

describe("dosesForDay", () => {
  it("lista os horários em ordem quando o remédio vale no dia", () => {
    expect(dosesForDay(med(), "2026-10-07")).toEqual(["08:00", "20:00"]);
  });
  it("respeita início e fim (inclusive)", () => {
    const m = med({ startDate: parseLocalDate("2026-10-05"), endDate: parseLocalDate("2026-10-10") });
    expect(dosesForDay(m, "2026-10-04")).toEqual([]);
    expect(dosesForDay(m, "2026-10-05")).toEqual(["08:00", "20:00"]);
    expect(dosesForDay(m, "2026-10-10")).toEqual(["08:00", "20:00"]);
    expect(dosesForDay(m, "2026-10-11")).toEqual([]);
  });
  it("encerrado vale só até o fim; sem fim não tem horário", () => {
    expect(isScheduledOn(med({ active: false }), "2026-10-07")).toBe(false);
    const ended = med({ active: false, endDate: parseLocalDate("2026-10-06") });
    expect(dosesForDay(ended, "2026-10-06")).toEqual(["08:00", "20:00"]);
    expect(dosesForDay(ended, "2026-10-07")).toEqual([]);
  });
  it("em uso x encerrada", () => {
    expect(isOngoing(med(), "2026-10-07")).toBe(true);
    expect(isOngoing(med({ endDate: parseLocalDate("2026-10-07") }), "2026-10-07")).toBe(true);
    expect(isOngoing(med({ endDate: parseLocalDate("2026-10-06") }), "2026-10-07")).toBe(false);
    expect(isOngoing(med({ active: false }), "2026-10-07")).toBe(false);
  });
  it("sem horário fixo não gera doses", () => {
    expect(dosesForDay(med({ times: [] }), "2026-10-07")).toEqual([]);
  });
  it("valida o horário enviado pelo formulário", () => {
    expect(isRealSlot(med(), "2026-10-07", "08:00")).toBe(true);
    expect(isRealSlot(med(), "2026-10-07", "8:00")).toBe(true);
    expect(isRealSlot(med(), "2026-10-07", "09:00")).toBe(false);
    expect(isRealSlot(med({ startDate: parseLocalDate("2026-10-08") }), "2026-10-07", "08:00")).toBe(false);
  });
});

describe("dias e horários do dia", () => {
  it("lista dias inclusive", () => {
    expect(dayKeysBetween("2026-10-30", "2026-11-02")).toEqual(["2026-10-30", "2026-10-31", "2026-11-01", "2026-11-02"]);
    expect(dayKeysBetween("2026-10-05", "2026-10-04")).toEqual([]);
  });
  it("junta e ordena horários de vários remédios", () => {
    const a = med({ id: "a", times: ["20:00", "08:00"] });
    const b = med({ id: "b", times: ["12:00"] });
    const slots = slotsForDay([a, b], "2026-10-07");
    expect(slots.map((s) => `${s.medication.id}@${s.time}`)).toEqual(["a@08:00", "b@12:00", "a@20:00"]);
    expect(slots[0].scheduledAt.toISOString()).toBe("2026-10-07T11:00:00.000Z");
  });
});

describe("adesão", () => {
  const from = parseLocalDate("2026-10-01");

  it("dadas ÷ previstas, com puladas e sem marcação", () => {
    const m = med();
    const to = parseLocalDate("2026-10-03"); // 2 dias → 4 doses
    const doses = [
      dose("m1", "2026-10-01", "08:00", "DADA"),
      dose("m1", "2026-10-01", "20:00", "DADA"),
      dose("m1", "2026-10-02", "08:00", "PULADA"),
    ];
    expect(adherence([m], doses, from, to)).toEqual({ expected: 4, given: 2, skipped: 1, missing: 1, pct: 50 });
  });

  it("não conta horários que ainda não chegaram, a não ser que já tenham sido marcados", () => {
    const m = med();
    const now = parseLocalDateTime("2026-10-01", "10:00");
    expect(adherence([m], [], from, now)).toMatchObject({ expected: 1, given: 0, pct: 0 });
    const early = [dose("m1", "2026-10-01", "20:00", "DADA")];
    expect(adherence([m], early, from, now)).toMatchObject({ expected: 2, given: 1, pct: 50 });
  });

  it("respeita início, fim e encerrado", () => {
    const to = parseLocalDate("2026-10-11"); // 10 dias
    const started = med({ times: ["08:00"], startDate: parseLocalDate("2026-10-09") });
    expect(adherence([started], [], from, to).expected).toBe(2);
    const ended = med({ id: "e", times: ["08:00"], active: false, endDate: parseLocalDate("2026-10-03") });
    expect(adherence([ended], [], from, to).expected).toBe(3);
    const stoppedNoEnd = med({ id: "s", active: false });
    expect(adherence([stoppedNoEnd], [], from, to).expected).toBe(0);
  });

  it("ignora marcações de horários que não existem mais e de outros remédios", () => {
    const m = med({ times: ["08:00"] });
    const doses = [dose("m1", "2026-10-01", "09:00", "DADA"), dose("outro", "2026-10-01", "08:00", "DADA")];
    expect(adherence([m], doses, from, parseLocalDate("2026-10-02"))).toMatchObject({ expected: 1, given: 0 });
  });

  it("sem doses previstas devolve pct null", () => {
    expect(adherence([], [], from, parseLocalDate("2026-10-08")).pct).toBeNull();
    expect(adherence([med()], [], from, from).expected).toBe(0);
  });

  it("tom visual", () => {
    expect(adherenceTone(null)).toBeUndefined();
    expect(adherenceTone(95)).toBe("pos");
    expect(adherenceTone(80)).toBeUndefined();
    expect(adherenceTone(50)).toBe("warn");
  });
});

describe("situação da dose", () => {
  const at = parseLocalDateTime("2026-10-07", "08:00");
  it("marcada vence tudo", () => {
    expect(slotState(at, "DADA", at)).toBe("DADA");
    expect(slotState(at, "PULADA", at)).toBe("PULADA");
  });
  it("na hora, atrasada ou mais tarde", () => {
    expect(slotState(at, null, parseLocalDateTime("2026-10-07", "07:40"))).toBe("AGORA");
    expect(slotState(at, null, parseLocalDateTime("2026-10-07", "08:30"))).toBe("AGORA");
    expect(slotState(at, null, parseLocalDateTime("2026-10-07", "08:31"))).toBe("ATRASADA");
    expect(slotState(at, null, parseLocalDateTime("2026-10-07", "07:00"))).toBe("DEPOIS");
  });
});

describe("histórico", () => {
  it("do mais recente ao mais antigo, sem horários futuros não marcados", () => {
    const m = med();
    const now = parseLocalDateTime("2026-10-07", "12:00");
    const doses = [dose("m1", "2026-10-06", "08:00", "DADA"), dose("m1", "2026-10-06", "20:00", "PULADA")];
    const h = doseHistory(m, doses, "2026-10-06", "2026-10-07", now);
    expect(h.map((d) => d.dayKey)).toEqual(["2026-10-07", "2026-10-06"]);
    expect(h[0].slots.map((s) => [s.time, s.status])).toEqual([["08:00", null]]);
    expect(h[1].slots.map((s) => [s.time, s.status])).toEqual([
      ["08:00", "DADA"],
      ["20:00", "PULADA"],
    ]);
  });
  it("não começa antes do início do remédio", () => {
    expect(clampFromKey("2026-10-01", parseLocalDate("2026-10-05"))).toBe("2026-10-05");
    expect(clampFromKey("2026-10-06", parseLocalDate("2026-10-05"))).toBe("2026-10-06");
    expect(clampFromKey("2026-10-06", null)).toBe("2026-10-06");
  });
});

describe("encerrar e reativar", () => {
  it("encerrar grava hoje, ou mantém um fim que já passou", () => {
    expect(endDateOnStop(null, "2026-10-07").toISOString()).toBe(parseLocalDate("2026-10-07").toISOString());
    expect(endDateOnStop(parseLocalDate("2026-12-01"), "2026-10-07").toISOString()).toBe(parseLocalDate("2026-10-07").toISOString());
    expect(endDateOnStop(parseLocalDate("2026-10-01"), "2026-10-07").toISOString()).toBe(parseLocalDate("2026-10-01").toISOString());
  });
  it("reativar recomeça hoje se tinha parado antes", () => {
    const start = parseLocalDate("2026-09-01");
    expect(datesOnResume({ startDate: start, endDate: parseLocalDate("2026-10-01") }, "2026-10-07")).toEqual({
      startDate: parseLocalDate("2026-10-07"),
      endDate: null,
    });
    expect(datesOnResume({ startDate: start, endDate: parseLocalDate("2026-10-07") }, "2026-10-07")).toEqual({
      startDate: start,
      endDate: null,
    });
  });
});
