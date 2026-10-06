import { describe, expect, it } from "vitest";
import { computePatterns, lastDaysRange, periodOf, weekStartKey, type LogLite } from "./patterns";
import { parseLocalDateTime } from "./dates";

const at = (d: string, t = "15:00") => parseLocalDateTime(d, t);
const crisis = (d: string, t: string, over: Partial<LogLite> = {}): LogLite => ({
  type: "CRISE",
  occurredAt: at(d, t),
  intensity: 2,
  durationMin: 20,
  triggers: ["BARULHO"],
  helped: ["ESPACO_CALMO"],
  location: "ESCOLA",
  ...over,
});
const sleep = (wakeDay: string, quality: number): LogLite => ({
  type: "SONO",
  occurredAt: at(wakeDay, "07:00"),
  sleepStart: parseLocalDateTime(wakeDay, "00:00").getTime() ? new Date(at(wakeDay, "07:00").getTime() - 9 * 3_600_000) : null,
  sleepEnd: at(wakeDay, "07:00"),
  sleepQuality: quality,
  wakings: 1,
});

describe("computePatterns", () => {
  const from = parseLocalDateTime("2026-09-01");
  const to = parseLocalDateTime("2026-10-01");

  it("conta crises, gatilhos e período do dia", () => {
    const logs = [
      crisis("2026-09-02", "15:00"),
      crisis("2026-09-03", "16:00"),
      crisis("2026-09-04", "13:30", { triggers: ["BARULHO", "FOME"], intensity: 3 }),
      crisis("2026-09-05", "09:00", { triggers: ["MUDANCA_ROTINA"], helped: ["NADA"] }),
      { type: "HUMOR", occurredAt: at("2026-09-02"), mood: 4 },
      { type: "HUMOR", occurredAt: at("2026-09-02", "20:00"), mood: 2 },
      crisis("2026-10-02", "15:00"), // fora do período
    ] satisfies LogLite[];
    const p = computePatterns(logs, from, to);
    expect(p.totals.crises).toBe(4);
    expect(p.totals.crisesStrong).toBe(1);
    expect(p.crisesByPeriod.TARDE).toBe(3);
    expect(p.topTriggers[0]).toMatchObject({ value: "BARULHO", count: 3, label: "Barulho" });
    expect(p.totals.moodAvg).toBe(3);
    expect(p.moodByDay).toEqual([{ day: "2026-09-02", avg: 3 }]);
    expect(p.crisesByDay).toHaveLength(30);
    expect(p.insights.some((s) => s.includes("3 de 4 crises aconteceram de tarde"))).toBe(true);
    expect(p.insights.some((s) => s.includes("barulho (3 vezes)"))).toBe(true);
    expect(p.insights.some((s) => s.includes("lugar calmo"))).toBe(true);
  });

  it("relaciona noite ruim com crise no dia seguinte", () => {
    const logs: LogLite[] = [
      sleep("2026-09-10", 1), crisis("2026-09-10", "10:00"),
      sleep("2026-09-11", 1), crisis("2026-09-11", "10:00"),
      sleep("2026-09-12", 1), crisis("2026-09-12", "10:00"),
      sleep("2026-09-13", 3),
      sleep("2026-09-14", 3),
      sleep("2026-09-15", 3), crisis("2026-09-15", "10:00"),
    ];
    const p = computePatterns(logs, from, to);
    expect(p.sleepVsCrises.afterBad).toMatchObject({ nights: 3, withCrisis: 3, rate: 1 });
    expect(p.sleepVsCrises.afterGood.rate).toBeCloseTo(1 / 3);
    expect(p.totals.sleepAvgHours).toBe(9);
    expect(p.insights.some((s) => s.startsWith("Depois de noites ruins houve crise em 100%"))).toBe(true);
  });

  it("tendência de queda", () => {
    const logs = [
      crisis("2026-09-01", "10:00"), crisis("2026-09-02", "10:00"), crisis("2026-09-03", "10:00"),
      crisis("2026-09-04", "10:00"), crisis("2026-09-05", "10:00"), crisis("2026-09-25", "10:00"),
    ];
    const p = computePatterns(logs, from, to);
    expect(p.trend).toEqual({ firstHalf: 5, secondHalf: 1, direction: "down" });
    expect(p.insights.some((s) => s.includes("diminuíram"))).toBe(true);
  });

  it("poucos registros gera aviso", () => {
    const p = computePatterns([], from, to);
    expect(p.totals.logs).toBe(0);
    expect(p.insights[0]).toContain("poucos registros");
  });

  it("ajudantes", () => {
    expect(periodOf(at("2026-09-01", "05:59"))).toBe("MADRUGADA");
    expect(periodOf(at("2026-09-01", "18:00"))).toBe("NOITE");
    expect(weekStartKey(at("2026-10-04"))).toBe("2026-09-28"); // domingo → segunda anterior
    expect(weekStartKey(at("2026-10-05"))).toBe("2026-10-05");
    const r = lastDaysRange(7, at("2026-10-06", "10:00"));
    expect(r.to.toISOString()).toBe(parseLocalDateTime("2026-10-07").toISOString());
    expect(r.from.toISOString()).toBe(parseLocalDateTime("2026-09-30").toISOString());
  });
});
