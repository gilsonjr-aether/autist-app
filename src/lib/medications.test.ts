import { describe, expect, it } from "vitest";
import { parseLocalDate, parseLocalDateTime } from "./dates";
import {
  DOSE_GRACE_MIN,
  adherence,
  adherenceText,
  adherenceTone,
  clampFromKey,
  combineAdherence,
  dayKeysBetween,
  doseHistory,
  dosesForDay,
  endDateOnEditStopped,
  endDateOnStop,
  isOngoing,
  isRealSlot,
  isScheduledOn,
  medicationAdherence,
  nextDayKey,
  normalizeTime,
  previousDayKey,
  resumePlan,
  sameTimes,
  scheduleChangeDay,
  skippedText,
  slotState,
  slotsForDay,
  sortTimes,
  timesLabel,
  type MedicationForAdherence,
  type MedicationLike,
} from "./medications";
import * as reportUtils from "./report-utils";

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
  /** Bem depois do período: todos os horários já passaram da folga. */
  const later = parseLocalDateTime("2026-12-01", "12:00");
  const amed = (over: Partial<MedicationForAdherence> = {}): MedicationForAdherence => ({
    ...med(),
    createdAt: parseLocalDate("2026-09-01"),
    ...over,
  });

  it("dadas ÷ previstas, com puladas e sem marcação", () => {
    const to = parseLocalDate("2026-10-03"); // 2 dias → 4 doses
    const doses = [
      dose("m1", "2026-10-01", "08:00", "DADA"),
      dose("m1", "2026-10-01", "20:00", "DADA"),
      dose("m1", "2026-10-02", "08:00", "PULADA"),
    ];
    expect(adherence([amed()], doses, from, to, later)).toEqual({ expected: 4, given: 2, skipped: 1, unmarked: 1, pct: 50 });
  });

  it("horário só conta depois da folga, a não ser que já tenha sido marcado", () => {
    const to = parseLocalDate("2026-10-02");
    expect(adherence([amed()], [], from, to, parseLocalDateTime("2026-10-01", "08:20")).expected).toBe(0);
    expect(adherence([amed()], [], from, to, parseLocalDateTime("2026-10-01", "08:31")).expected).toBe(1);
    const now = parseLocalDateTime("2026-10-01", "10:00");
    expect(adherence([amed()], [], from, to, now)).toMatchObject({ expected: 1, given: 0, pct: 0 });
    const early = [dose("m1", "2026-10-01", "20:00", "DADA")];
    expect(adherence([amed()], early, from, to, now)).toMatchObject({ expected: 2, given: 1, pct: 50 });
  });

  it("dias antes do cadastro no app só contam com marcação (início da receita pode ser antigo)", () => {
    // Cadastrado em 07/10 às 10:00 com "Começou em" 01/09 e horários 08:00/20:00.
    const m = amed({ startDate: parseLocalDate("2026-09-01"), createdAt: parseLocalDateTime("2026-10-07", "10:00") });
    const now = parseLocalDateTime("2026-10-07", "10:00");
    const to = parseLocalDate("2026-10-08");
    // Só a dose de 08:00 do próprio dia do cadastro é prevista (como no relatório).
    expect(adherence([m], [], parseLocalDate("2026-10-01"), to, now)).toMatchObject({ expected: 1, given: 0 });
    expect(adherence([m], [], parseLocalDate("2026-09-08"), to, now).expected).toBe(1);
    // Marcação de dia anterior ao cadastro conta.
    const backfill = [dose("m1", "2026-10-03", "08:00", "DADA")];
    expect(adherence([m], backfill, parseLocalDate("2026-10-01"), to, now)).toMatchObject({ expected: 2, given: 1 });
  });

  it("respeita início, fim e encerrado", () => {
    const to = parseLocalDate("2026-10-11"); // 10 dias
    const started = amed({ times: ["08:00"], startDate: parseLocalDate("2026-10-09") });
    expect(adherence([started], [], from, to, later).expected).toBe(2);
    const ended = amed({ id: "e", times: ["08:00"], active: false, endDate: parseLocalDate("2026-10-03") });
    expect(adherence([ended], [], from, to, later).expected).toBe(3);
    const stoppedNoEnd = amed({ id: "s", active: false });
    expect(adherence([stoppedNoEnd], [], from, to, later).expected).toBe(0);
  });

  it("ignora marcações de horários que não existem mais e de outros remédios", () => {
    const m = amed({ times: ["08:00"] });
    const doses = [dose("m1", "2026-10-01", "09:00", "DADA"), dose("outro", "2026-10-01", "08:00", "DADA")];
    expect(adherence([m], doses, from, parseLocalDate("2026-10-02"), later)).toMatchObject({ expected: 1, given: 0 });
  });

  it("sem doses previstas devolve pct null", () => {
    expect(adherence([], [], from, parseLocalDate("2026-10-08"), later).pct).toBeNull();
    expect(adherence([amed()], [], from, from, later).expected).toBe(0);
    expect(medicationAdherence(amed({ times: [] }), [], from, parseLocalDate("2026-10-08"), later).pct).toBeNull();
  });

  it("soma de vários remédios", () => {
    const a = { expected: 4, given: 3, skipped: 1, unmarked: 0, pct: 75 };
    const b = { expected: 6, given: 3, skipped: 0, unmarked: 3, pct: 50 };
    expect(combineAdherence([a, b])).toEqual({ expected: 10, given: 6, skipped: 1, unmarked: 3, pct: 60 });
  });

  it("é a MESMA regra do relatório", () => {
    expect(reportUtils.medicationAdherence).toBe(medicationAdherence);
    expect(reportUtils.combineAdherence).toBe(combineAdherence);
    expect(reportUtils.DOSE_GRACE_MIN).toBe(DOSE_GRACE_MIN);
  });

  it("trocar o horário com registro novo não muda a adesão dos dias passados", () => {
    // 30 dias dados às 08:00; em 07/10 a receita passa para 09:00.
    const doses = dayKeysBetween("2026-09-07", "2026-10-06").map((d) => dose("old", d, "08:00", "DADA"));
    const old = amed({
      id: "old",
      times: ["08:00"],
      startDate: parseLocalDate("2026-09-07"),
      createdAt: parseLocalDate("2026-09-07"),
      active: false,
      endDate: parseLocalDate("2026-10-06"),
    });
    const next = amed({ id: "new", times: ["09:00"], startDate: parseLocalDate("2026-10-07"), createdAt: parseLocalDateTime("2026-10-07", "08:30") });
    const now = parseLocalDateTime("2026-10-07", "12:00");
    const a = adherence([old, next], doses, parseLocalDate("2026-09-08"), parseLocalDate("2026-10-08"), now);
    // 29 dias antigos dados + a dose de 09:00 de hoje ainda sem marcação
    expect(a).toMatchObject({ expected: 30, given: 29, unmarked: 1 });
  });

  it("textos com plural certo", () => {
    expect(adherenceText({ expected: 1, given: 1, skipped: 0, unmarked: 0, pct: 100 })).toBe("1 de 1 dose dada");
    expect(adherenceText({ expected: 4, given: 3, skipped: 0, unmarked: 1, pct: 75 })).toBe("3 de 4 doses dadas");
    expect(adherenceText({ expected: 0, given: 0, skipped: 0, unmarked: 0, pct: null })).toBe("Nenhuma dose prevista");
    expect(skippedText(1)).toBe("1 não dada");
    expect(skippedText(2)).toBe("2 não dadas");
    expect(skippedText(0)).toBe("");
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
  it("antes do cadastro no app só mostra o que foi marcado", () => {
    const m = { ...med({ times: ["08:00"] }), createdAt: parseLocalDateTime("2026-10-07", "10:00") };
    const now = parseLocalDateTime("2026-10-07", "12:00");
    const doses = [dose("m1", "2026-10-05", "08:00", "DADA")];
    const h = doseHistory(m, doses, "2026-10-04", "2026-10-07", now);
    expect(h.map((d) => [d.dayKey, d.slots.map((s) => s.status)])).toEqual([
      ["2026-10-07", [null]],
      ["2026-10-05", ["DADA"]],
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

  const today = "2026-10-07";
  const d = (k: string) => parseLocalDate(k);

  it("parou hoje (ou ainda nem terminou): reativa o mesmo registro e mantém o início", () => {
    expect(resumePlan({ active: false, startDate: d("2026-09-01"), endDate: d(today) }, today)).toEqual({
      mode: "same",
      startDate: d("2026-09-01"),
    });
    expect(resumePlan({ active: true, startDate: d("2026-09-01"), endDate: null }, today)).toEqual({
      mode: "same",
      startDate: d("2026-09-01"),
    });
  });

  it("parou antes de hoje: o registro antigo fica como está e um novo começa hoje", () => {
    // Risperidona de 01/01 a 31/03, reativada em 07/10: o início real (01/01) não é apagado.
    expect(resumePlan({ active: false, startDate: d("2026-01-01"), endDate: d("2026-03-31") }, today)).toEqual({
      mode: "new",
      startDate: d(today),
    });
    // Encerrou por engano ontem e reativa hoje.
    expect(resumePlan({ active: false, startDate: d("2026-09-01"), endDate: d("2026-10-06") }, today)).toEqual({
      mode: "new",
      startDate: d(today),
    });
    // Ativo com fim que já passou também não reescreve o período antigo.
    expect(resumePlan({ active: true, startDate: null, endDate: d("2026-10-01") }, today).mode).toBe("new");
    // Encerrado sem fim (registro antigo): não inventa dias passados.
    expect(resumePlan({ active: false, startDate: d("2026-01-01"), endDate: null }, today)).toEqual({
      mode: "new",
      startDate: d(today),
    });
  });

  it("início ainda no futuro é mantido", () => {
    // Começa 14/10, encerrado em 07/10 (antes de começar), reativado em 08/10.
    expect(resumePlan({ active: false, startDate: d("2026-10-14"), endDate: d("2026-10-07") }, "2026-10-08")).toEqual({
      mode: "same",
      startDate: d("2026-10-14"),
    });
    // Parou depois de valer, com início futuro? (não acontece, mas não adianta o início)
    expect(resumePlan({ active: false, startDate: d("2026-10-20"), endDate: d("2026-10-01") }, today)).toEqual({
      mode: "same",
      startDate: d("2026-10-20"),
    });
  });

  it("nunca chegou a valer e o início já passou: começa hoje no mesmo registro", () => {
    expect(resumePlan({ active: false, startDate: d("2026-10-03"), endDate: d("2026-10-01") }, today)).toEqual({
      mode: "same",
      startDate: d(today),
    });
  });

  it("editar um encerrado com fim vazio mantém o fim gravado", () => {
    const end = d("2026-03-31");
    expect(endDateOnEditStopped(null, end, today)?.toISOString()).toBe(end.toISOString());
    expect(endDateOnEditStopped(d("2026-12-01"), end, today)?.toISOString()).toBe(d(today).toISOString());
    expect(endDateOnEditStopped(d("2026-02-10"), end, today)?.toISOString()).toBe(d("2026-02-10").toISOString());
    expect(endDateOnEditStopped(null, null, today)).toBeNull();
  });
});

describe("troca de horários", () => {
  const base = {
    med: { times: ["08:00"], active: true, endDate: null },
    newTimes: ["09:00"],
    newEndDate: null,
    todayKey: "2026-10-07",
    markedBeforeToday: true,
    markedTimesToday: [] as string[],
  };

  it("horários iguais: edita o mesmo registro", () => {
    expect(sameTimes(["8:00", "20:00"], ["20:00", "08:00"])).toBe(true);
    expect(scheduleChangeDay({ ...base, newTimes: ["8:00"] })).toBeNull();
  });

  it("com doses marcadas antes de hoje: horários novos valem a partir de hoje num registro novo", () => {
    expect(scheduleChangeDay(base)).toBe("2026-10-07");
    expect(scheduleChangeDay({ ...base, markedTimesToday: ["08:00"], newTimes: ["08:00", "20:00"] })).toBe("2026-10-07");
  });

  it("sem nenhuma marcação para preservar: edita o mesmo registro", () => {
    expect(scheduleChangeDay({ ...base, markedBeforeToday: false })).toBeNull();
    expect(scheduleChangeDay({ ...base, markedBeforeToday: false, markedTimesToday: ["08:00"], newTimes: ["08:00", "20:00"] })).toBeNull();
  });

  it("hoje já tem dose marcada num horário que sai: os novos valem a partir de amanhã", () => {
    expect(scheduleChangeDay({ ...base, markedTimesToday: ["08:00"] })).toBe("2026-10-08");
    expect(scheduleChangeDay({ ...base, markedBeforeToday: false, markedTimesToday: ["08:00"] })).toBe("2026-10-08");
  });

  it("remédio que não está em uso é só correção", () => {
    expect(scheduleChangeDay({ ...base, med: { ...base.med, active: false, endDate: parseLocalDate("2026-10-01") } })).toBeNull();
    expect(scheduleChangeDay({ ...base, med: { ...base.med, endDate: parseLocalDate("2026-10-01") } })).toBeNull();
  });

  it("fim novo antes do dia da troca: edita o mesmo registro", () => {
    expect(scheduleChangeDay({ ...base, newEndDate: parseLocalDate("2026-10-06") })).toBeNull();
    expect(scheduleChangeDay({ ...base, newEndDate: parseLocalDate("2026-10-07") })).toBe("2026-10-07");
  });

  it("dia seguinte e anterior", () => {
    expect(nextDayKey("2026-10-31")).toBe("2026-11-01");
    expect(previousDayKey("2026-11-01")).toBe("2026-10-31");
  });
});
