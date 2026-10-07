import { describe, expect, it } from "vitest";
import { parseLocalDateTime } from "./dates";
import {
  BREATH_CYCLES,
  BREATH_CYCLE_SECONDS,
  BREATH_TOTAL_SECONDS,
  DAILY_MESSAGES,
  ENERGY_SCALE,
  HISTORY_DAYS,
  SCALES,
  breathStateAt,
  dailyMessage,
  greetingName,
  helpMessage,
  historyDays,
  historyStart,
  isHelpRequestKey,
  isScaleValue,
  lastDayKeys,
  latestPerDay,
  needsSupport,
  scaleOption,
  supportSignals,
  todayCheckin,
  whatsappPhone,
  whatsappUrl,
} from "./selfcare";

// "Agora": quarta, 07/10/2026, 12:00 em Brasília.
const NOW = parseLocalDateTime("2026-10-07", "12:00");

function ci(date: string, energy: number, stress: number, time = "09:00", sleep = 3) {
  return { createdAt: parseLocalDateTime(date, time), energy, stress, sleep, support: null };
}

describe("escalas", () => {
  it("têm 5 opções de 1 a 5 e só o apoio é opcional", () => {
    for (const s of SCALES) {
      expect(s.options.map((o) => o.value)).toEqual(["1", "2", "3", "4", "5"]);
      expect(s.options.every((o) => o.emoji && o.label)).toBe(true);
    }
    expect(SCALES.filter((s) => s.optional).map((s) => s.key)).toEqual(["support"]);
  });

  it("acha a opção pelo número", () => {
    expect(scaleOption(ENERGY_SCALE, 1)?.label).toBe("Esgotada");
    expect(scaleOption(ENERGY_SCALE, null)).toBeUndefined();
    expect(scaleOption(ENERGY_SCALE, 9)).toBeUndefined();
    expect(isScaleValue(3)).toBe(true);
    expect(isScaleValue(0)).toBe(false);
    expect(isScaleValue(2.5)).toBe(false);
  });
});

describe("dias no fuso de Brasília", () => {
  it("último check-in de cada dia", () => {
    const a = ci("2026-10-06", 2, 4, "08:00");
    const b = ci("2026-10-06", 4, 2, "21:00");
    const m = latestPerDay([b, a]);
    expect(m.size).toBe(1);
    expect(m.get("2026-10-06")).toBe(b);
  });

  it("23h de Brasília (02h UTC do dia seguinte) conta no dia de Brasília", () => {
    const late = ci("2026-10-06", 3, 3, "23:30");
    expect(late.createdAt.toISOString()).toBe("2026-10-07T02:30:00.000Z");
    expect(todayCheckin([late], NOW)).toBeNull();
    expect(latestPerDay([late]).has("2026-10-06")).toBe(true);
  });

  it("check-in de hoje é o mais recente de hoje", () => {
    const morning = ci("2026-10-07", 2, 4, "07:00");
    const noon = ci("2026-10-07", 3, 3, "11:00");
    expect(todayCheckin([noon, morning], NOW)).toBe(noon);
  });

  it("últimos dias do mais antigo até hoje", () => {
    expect(lastDayKeys(3, NOW)).toEqual(["2026-10-05", "2026-10-06", "2026-10-07"]);
    expect(historyStart(HISTORY_DAYS, NOW).toISOString()).toBe(parseLocalDateTime("2026-09-24", "00:00").toISOString());
  });

  it("histórico de 14 dias com buracos", () => {
    const h = historyDays([ci("2026-10-07", 4, 2), ci("2026-09-24", 1, 5), ci("2026-09-20", 1, 5)], 14, NOW);
    expect(h).toHaveLength(14);
    expect(h[0].key).toBe("2026-09-24");
    expect(h[0].checkin?.energy).toBe(1);
    expect(h[13].key).toBe("2026-10-07");
    expect(h[13].checkin?.energy).toBe(4);
    expect(h.filter((d) => d.checkin)).toHaveLength(2);
  });
});

describe("needsSupport", () => {
  it("estresse 4+ em 3 dos últimos 7 dias", () => {
    const list = [ci("2026-10-07", 3, 4), ci("2026-10-05", 3, 5), ci("2026-10-01", 3, 4)];
    expect(supportSignals(list, NOW)).toMatchObject({ highStressDays: 3, lowEnergyDays: 0, needsSupport: true });
    expect(needsSupport(list, NOW)).toBe(true);
  });

  it("estresse alto em só 2 dias não basta", () => {
    expect(needsSupport([ci("2026-10-07", 3, 5), ci("2026-10-06", 3, 4), ci("2026-10-05", 3, 3)], NOW)).toBe(false);
  });

  it("dias fora da janela de 7 dias não contam", () => {
    // 30/09 é o 8º dia antes de hoje (07/10 conta como o 1º)
    const list = [ci("2026-10-07", 3, 4), ci("2026-10-06", 3, 4), ci("2026-09-30", 3, 5)];
    expect(supportSignals(list, NOW).highStressDays).toBe(2);
    expect(needsSupport(list, NOW)).toBe(false);
    expect(needsSupport([...list, ci("2026-10-01", 3, 4)], NOW)).toBe(true);
  });

  it("vários check-ins no mesmo dia contam uma vez (vale o último)", () => {
    const list = [
      ci("2026-10-07", 3, 5, "07:00"),
      ci("2026-10-07", 3, 5, "08:00"),
      ci("2026-10-07", 3, 5, "09:00"),
      ci("2026-10-06", 3, 5, "07:00"),
      ci("2026-10-06", 3, 2, "22:00"), // refez à noite: dia tranquilo
    ];
    expect(supportSignals(list, NOW).highStressDays).toBe(1);
    expect(needsSupport(list, NOW)).toBe(false);
  });

  it("energia 2 ou menos em 4 dos últimos 7 dias", () => {
    const three = [ci("2026-10-07", 2, 1), ci("2026-10-06", 1, 1), ci("2026-10-04", 2, 1)];
    expect(needsSupport(three, NOW)).toBe(false);
    expect(needsSupport([...three, ci("2026-10-02", 1, 2)], NOW)).toBe(true);
    expect(supportSignals([...three, ci("2026-10-02", 3, 2)], NOW).lowEnergyDays).toBe(3);
  });

  it("sem check-ins não pede apoio", () => {
    expect(needsSupport([], NOW)).toBe(false);
  });
});

describe("mensagem do dia", () => {
  it("é a mesma o dia todo e muda à meia-noite de Brasília", () => {
    const morning = dailyMessage(parseLocalDateTime("2026-10-07", "00:05"));
    const night = dailyMessage(parseLocalDateTime("2026-10-07", "23:55"));
    const tomorrow = dailyMessage(parseLocalDateTime("2026-10-08", "00:05"));
    expect(morning).toBe(night);
    expect(tomorrow).not.toBe(morning);
    expect(DAILY_MESSAGES).toContain(morning);
  });

  it("percorre a lista inteira em dias seguidos", () => {
    const seen = new Set<string>();
    for (let i = 0; i < DAILY_MESSAGES.length; i++) {
      seen.add(dailyMessage(parseLocalDateTime(`2026-11-${String(i + 1).padStart(2, "0")}`, "12:00")));
    }
    expect(seen.size).toBe(DAILY_MESSAGES.length);
  });
});

describe("pedir ajuda pelo WhatsApp", () => {
  it("nome curto para cumprimentar", () => {
    expect(greetingName("Vó Maria")).toBe("Vó Maria");
    expect(greetingName("Maria da Silva Santos")).toBe("Maria");
    expect(greetingName("  ")).toBe("");
    expect(greetingName(null)).toBe("");
  });

  it("mensagens prontas com nome de quem recebe e da criança", () => {
    const m = helpMessage("FICAR_1H", { contactName: "Paula Souza", childName: "Theo" });
    expect(m.startsWith("Oi, Paula Souza! Tudo bem?")).toBe(true);
    expect(m).toContain("ficar com Theo por 1 hora");
    expect(helpMessage("BUSCAR_ESCOLA")).toContain("buscar a criança na escola");
    expect(helpMessage("CONVERSAR").startsWith("Oi! Tudo bem?")).toBe(true);
    expect(helpMessage("REFEICAO", { childName: "Theo" })).toContain("refeição");
    expect(isHelpRequestKey("CONVERSAR")).toBe(true);
    expect(isHelpRequestKey("DINHEIRO")).toBe(false);
  });

  it("normaliza telefone para o WhatsApp", () => {
    expect(whatsappPhone("(11) 98765-4321")).toBe("5511987654321");
    expect(whatsappPhone("011 98765-4321")).toBe("5511987654321");
    expect(whatsappPhone("+55 11 98765-4321")).toBe("5511987654321");
    expect(whatsappPhone("(55) 3222-1111")).toBe("555532221111");
    expect(whatsappPhone("98765-4321")).toBeNull(); // sem DDD
    expect(whatsappPhone("192")).toBeNull();
    expect(whatsappPhone("0800 123 4567")).toBeNull();
    expect(whatsappPhone(null)).toBeNull();
  });

  it("link wa.me com e sem número, com o texto codificado", () => {
    expect(whatsappUrl("5511987654321", "Oi! Tudo bem? 💙")).toBe(
      `https://wa.me/5511987654321?text=${encodeURIComponent("Oi! Tudo bem? 💙")}`
    );
    expect(whatsappUrl(null, "a&b=c")).toBe("https://wa.me/?text=a%26b%3Dc");
    // número malformado nunca vai para a URL
    expect(whatsappUrl("11/../x", "oi")).toBe("https://wa.me/?text=oi");
  });
});

describe("respiração guiada", () => {
  it("4-4-6 em 5 ciclos (70 s)", () => {
    expect(BREATH_CYCLE_SECONDS).toBe(14);
    expect(BREATH_CYCLES).toBe(5);
    expect(BREATH_TOTAL_SECONDS).toBe(70);
  });

  it("fases e contagem", () => {
    const s0 = breathStateAt(0);
    expect(s0).toMatchObject({ done: false, cycle: 1, phaseIndex: 0, remaining: 4 });
    expect(breathStateAt(3_900)).toMatchObject({ phaseIndex: 0, remaining: 1 });
    expect(breathStateAt(4_000)).toMatchObject({ phaseIndex: 1, remaining: 4 });
    expect(breathStateAt(8_000)).toMatchObject({ phaseIndex: 2, remaining: 6 });
    expect(breathStateAt(13_999)).toMatchObject({ cycle: 1, phaseIndex: 2, remaining: 1 });
    expect(breathStateAt(14_000)).toMatchObject({ cycle: 2, phaseIndex: 0 });
    expect(breathStateAt(69_999)).toMatchObject({ cycle: 5, phaseIndex: 2, remaining: 1 });
    expect(breathStateAt(70_000)).toEqual({ done: true });
    expect(breathStateAt(-500)).toMatchObject({ cycle: 1, phaseIndex: 0 });
  });
});
