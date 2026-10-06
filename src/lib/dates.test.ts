import { describe, expect, it } from "vitest";
import { ageInMonths, ageLabel, formatDuration, localHour, parseLocalDateTime, relativeDayLabel, toLocalDateInput, toLocalTimeInput } from "./dates";

describe("datas em Brasília", () => {
  it("converte hora local para UTC (UTC−3)", () => {
    const d = parseLocalDateTime("2026-10-06", "22:30");
    expect(d.toISOString()).toBe("2026-10-07T01:30:00.000Z");
    expect(toLocalDateInput(d)).toBe("2026-10-06");
    expect(toLocalTimeInput(d)).toBe("22:30");
    expect(localHour(d)).toBe(22);
  });
  it("rótulos relativos", () => {
    const now = parseLocalDateTime("2026-10-06", "23:50");
    expect(relativeDayLabel(parseLocalDateTime("2026-10-06", "08:00"), now)).toBe("Hoje");
    expect(relativeDayLabel(parseLocalDateTime("2026-10-05", "23:59"), now)).toBe("Ontem");
    expect(relativeDayLabel(parseLocalDateTime("2026-10-07", "00:10"), now)).toBe("Amanhã");
  });
  it("idade", () => {
    const now = parseLocalDateTime("2026-10-06");
    expect(ageLabel(parseLocalDateTime("2021-03-15"), now)).toBe("5 anos e 6 meses");
    expect(ageLabel(parseLocalDateTime("2025-11-06"), now)).toBe("11 meses");
    expect(ageLabel(parseLocalDateTime("2025-10-06"), now)).toBe("1 ano");
    expect(ageInMonths(parseLocalDateTime("2024-10-07"), now)).toBe(23);
  });
  it("duração", () => {
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDuration(80)).toBe("1h20");
    expect(formatDuration(120)).toBe("2h");
  });
  it("rejeita data inválida", () => {
    expect(() => parseLocalDateTime("2026-13-40")).toThrow();
  });
});
