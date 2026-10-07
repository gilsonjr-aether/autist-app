import { describe, expect, it } from "vitest";
import {
  auditSummary,
  capitalize,
  childCallName,
  countByType,
  defaultMilestoneTitle,
  defaultSleepTimes,
  endOfLocalToday,
  formatDecimal,
  formatHours,
  groupByLocalDay,
  groupByMonth,
  isLogType,
  labelList,
  manualMilestoneDate,
  mergeConquests,
  mergeFoods,
  monthLabel,
  nextFoodStatusOnTry,
  normalizeFoodName,
  parseAntesParam,
  parseDiasParam,
  parseFoods,
  parseTipoParam,
  safeLocalDateTime,
  shortDayLabel,
  summarizeLog,
  timelineWindowStart,
  truncate,
  validateOccurredAt,
  validateSleepRange,
} from "./diary";
import { FOOD_ADD_SCHEMA, MILESTONE_SCHEMA, QUICK_MOOD_SCHEMA, parseLogForm } from "./diary-forms";
import { TRIGGERS } from "./constants";
import { parseLocalDateTime, toLocalDateInput, toLocalTimeInput } from "./dates";

const at = (d: string, t = "12:00") => parseLocalDateTime(d, t);
const NOW = at("2026-10-06", "14:30");

function form(entries: Record<string, string | string[]>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) {
    if (Array.isArray(v)) for (const x of v) fd.append(k, x);
    else fd.append(k, v);
  }
  return fd;
}

describe("summarizeLog", () => {
  it("resume uma crise com intensidade, duração, gatilhos e local", () => {
    expect(
      summarizeLog({
        type: "CRISE",
        intensity: 3,
        durationMin: 20,
        triggers: ["BARULHO", "ESPERA"],
        location: "ESCOLA",
      })
    ).toBe("Crise forte · 20 min · Barulho, Esperar / fila · Escola");
  });

  it("crise com muitos gatilhos mostra +N e duração longa em horas", () => {
    expect(
      summarizeLog({ type: "CRISE", intensity: 1, durationMin: 80, triggers: ["BARULHO", "LUZ", "TOQUE", "FOME", "DOR"] })
    ).toBe("Crise leve · 1h20 · Barulho, Luz / brilho, Toque / roupa / textura +2");
  });

  it("crise sem detalhes vira só 'Crise'", () => {
    expect(summarizeLog({ type: "CRISE" })).toBe("Crise");
  });

  it("resume humor", () => {
    expect(summarizeLog({ type: "HUMOR", mood: 4 })).toBe("Humor: Bom");
    expect(summarizeLog({ type: "HUMOR", mood: 1 })).toBe("Humor: Muito difícil");
  });

  it("resume sono com horas, despertares e qualidade", () => {
    expect(
      summarizeLog({
        type: "SONO",
        sleepStart: at("2026-10-05", "21:00"),
        sleepEnd: at("2026-10-06", "06:30"),
        wakings: 2,
        sleepQuality: 1,
      })
    ).toBe("Sono de 9h30 · acordou 2 vezes · noite ruim");
    expect(summarizeLog({ type: "SONO", wakings: 0, sleepQuality: 3 })).toBe("Sono · não acordou à noite · noite boa");
    expect(summarizeLog({ type: "SONO", wakings: 1 })).toBe("Sono · acordou 1 vez");
  });

  it("resume alimentação", () => {
    expect(summarizeLog({ type: "ALIMENTACAO", foodStatus: "BEM", foods: ["Arroz", "Feijão"] })).toBe("Comeu bem · arroz, feijão");
    expect(
      summarizeLog({ type: "ALIMENTACAO", foodStatus: "RECUSOU", foods: ["A", "B", "C", "D", "E", "F"] })
    ).toBe("Recusou · a, b, c, d +2");
  });

  it("conquista e anotação usam o texto (encurtado)", () => {
    expect(summarizeLog({ type: "CONQUISTA", note: "Pediu água\ncom palavras" })).toBe("Pediu água com palavras");
    expect(summarizeLog({ type: "NOTA", note: "x".repeat(200) })).toHaveLength(90);
    expect(summarizeLog({ type: "NOTA", note: null })).toBe("Anotação");
    expect(summarizeLog({ type: "CONQUISTA" })).toBe("Conquista");
  });

  it("saúde lista os sintomas ou a anotação", () => {
    expect(summarizeLog({ type: "SAUDE", healthTags: ["FEBRE", "DOR"] })).toBe("Saúde: Febre, Dor");
    expect(summarizeLog({ type: "SAUDE", healthTags: [], note: "Tossiu à noite" })).toBe("Saúde: Tossiu à noite");
    expect(summarizeLog({ type: "SAUDE" })).toBe("Saúde");
  });
});

describe("alimentos", () => {
  it("normaliza nomes", () => {
    expect(normalizeFoodName("  BANANA  ")).toBe("Banana");
    expect(normalizeFoodName("pão   de queijo")).toBe("Pão de queijo");
    expect(normalizeFoodName("   ")).toBe("");
    expect(normalizeFoodName("a".repeat(60))).toHaveLength(40);
  });

  it("separa a lista por vírgula, ponto e vírgula e linha, sem repetir", () => {
    expect(parseFoods("arroz, feijão; banana\n ovo, Arroz,, ")).toEqual(["Arroz", "Feijão", "Banana", "Ovo"]);
    expect(parseFoods(undefined)).toEqual([]);
    expect(parseFoods("a,b,c,d", 2)).toEqual(["A", "B"]);
  });

  it("junta listas sem repetir", () => {
    expect(mergeFoods(["Arroz", "Ovo"], ["ovo", "Banana"])).toEqual(["Arroz", "Ovo", "Banana"]);
  });

  it("experimentar de novo: recusado/novo vira experimentando, aceito continua aceito", () => {
    expect(nextFoodStatusOnTry(undefined)).toBe("EM_TESTE");
    expect(nextFoodStatusOnTry("RECUSA")).toBe("EM_TESTE");
    expect(nextFoodStatusOnTry("EM_TESTE")).toBe("EM_TESTE");
    expect(nextFoodStatusOnTry("ACEITA")).toBe("ACEITA");
  });
});

describe("datas do formulário", () => {
  it("fim do dia local é 00:00 de amanhã em Brasília", () => {
    expect(endOfLocalToday(NOW).toISOString()).toBe("2026-10-07T03:00:00.000Z");
    // 23:30 de Brasília já é dia 7 em UTC, mas o dia local ainda é 6
    expect(endOfLocalToday(at("2026-10-06", "23:30")).toISOString()).toBe("2026-10-07T03:00:00.000Z");
  });

  it("aceita hoje (mesmo mais tarde) e recusa amanhã", () => {
    expect(validateOccurredAt(at("2026-10-06", "23:59"), NOW)).toBeNull();
    expect(validateOccurredAt(at("2026-10-07", "00:00"), NOW)).toMatch(/depois de hoje/);
    expect(validateOccurredAt(at("2005-01-01"), NOW)).toMatch(/passado/);
    expect(validateOccurredAt(new Date(NaN), NOW)).toMatch(/Confira/);
  });

  it("valida o intervalo de sono", () => {
    expect(validateSleepRange(at("2026-10-05", "21:00"), at("2026-10-06", "07:00"), NOW)).toBeNull();
    expect(validateSleepRange(at("2026-10-06", "07:00"), at("2026-10-05", "21:00"), NOW)).toMatch(/depois da hora/);
    expect(validateSleepRange(at("2026-10-06", "07:00"), at("2026-10-06", "07:00"), NOW)).toMatch(/depois da hora/);
    expect(validateSleepRange(at("2026-10-04", "21:00"), at("2026-10-06", "07:00"), NOW)).toMatch(/20 horas/);
    expect(validateSleepRange(at("2026-10-06", "21:00"), at("2026-10-07", "07:00"), NOW)).toMatch(/depois de hoje/);
    // exatamente 20h é aceito
    expect(validateSleepRange(at("2026-10-05", "10:00"), at("2026-10-06", "06:00"), NOW)).toBeNull();
  });

  it("recusa datas inexistentes", () => {
    expect(safeLocalDateTime("2026-02-31", "10:00")).toBeNull();
    expect(safeLocalDateTime("2026-13-01", "10:00")).toBeNull();
    expect(safeLocalDateTime("2026-10-06", "10:00")?.toISOString()).toBe("2026-10-06T13:00:00.000Z");
  });

  it("padrão do sono: ontem 21:00 até hoje 07:00", () => {
    expect(defaultSleepTimes(at("2026-10-01", "08:00"))).toEqual({
      startDate: "2026-09-30",
      startTime: "21:00",
      endDate: "2026-10-01",
      endTime: "07:00",
    });
  });

  it("janela da linha do tempo cobre 14 dias até o dia do registro mais recente", () => {
    const start = timelineWindowStart(at("2026-10-06", "22:00"));
    expect(toLocalDateInput(start)).toBe("2026-09-23");
    expect(toLocalTimeInput(start)).toBe("00:00");
  });
});

describe("parâmetros de URL", () => {
  it("tipo", () => {
    expect(parseTipoParam("CRISE")).toBe("CRISE");
    expect(parseTipoParam("crise")).toBeNull();
    expect(parseTipoParam(["SONO", "CRISE"])).toBe("SONO");
    expect(parseTipoParam(undefined)).toBeNull();
    expect(isLogType("NOTA")).toBe(true);
  });

  it("antes", () => {
    expect(parseAntesParam("2026-09-20")).toBe("2026-09-20");
    expect(parseAntesParam("2026-02-30")).toBeNull();
    expect(parseAntesParam("ontem")).toBeNull();
  });

  it("dias", () => {
    expect(parseDiasParam("7")).toBe(7);
    expect(parseDiasParam("90")).toBe(90);
    expect(parseDiasParam("15")).toBe(30);
    expect(parseDiasParam(undefined)).toBe(30);
  });
});

describe("textos", () => {
  it("formata números e rótulos", () => {
    expect(formatDecimal(3.75)).toBe("3,8");
    expect(formatDecimal(4)).toBe("4");
    expect(formatHours(9.3)).toBe("9h18");
    expect(formatHours(0.5)).toBe("30 min");
    expect(shortDayLabel("2026-10-06")).toBe("06/10");
    expect(monthLabel("2026-03")).toBe("março de 2026");
    expect(truncate("  muito   espaço  ", 50)).toBe("muito espaço");
    expect(labelList(["BARULHO"], TRIGGERS)).toBe("Barulho");
    expect(labelList(["XYZ"], TRIGGERS)).toBe("XYZ");
    expect(childCallName({ name: "Pedro Henrique", nickname: null })).toBe("Pedro");
    expect(childCallName({ name: "Pedro Henrique", nickname: "Pepe" })).toBe("Pepe");
    expect(capitalize("terça-feira, 6 de outubro")).toBe("Terça-feira, 6 de outubro");
    expect(capitalize("")).toBe("");
  });

  it("auditoria nunca leva conteúdo", () => {
    expect(auditSummary("CRISE")).toBe("Registro de crise");
    expect(auditSummary("ALIMENTACAO")).toBe("Registro de alimentação");
  });
});

describe("agrupamentos", () => {
  it("agrupa por dia local (fuso de Brasília)", () => {
    const logs = [
      { id: "a", type: "HUMOR", occurredAt: at("2026-10-06", "23:30") }, // 02:30 UTC do dia 7
      { id: "b", type: "CRISE", occurredAt: at("2026-10-06", "08:00") },
      { id: "c", type: "CRISE", occurredAt: at("2026-10-05", "20:00") },
    ];
    const g = groupByLocalDay(logs);
    expect(g.map((d) => d.day)).toEqual(["2026-10-06", "2026-10-05"]);
    expect(g[0].items.map((i) => i.id)).toEqual(["a", "b"]);
    expect(countByType(g[0].items)).toEqual([
      { type: "HUMOR", emoji: "🙂", label: "Humor", count: 1 },
      { type: "CRISE", emoji: "🌩️", label: "Crise", count: 1 },
    ]);
  });

  it("junta marcos e conquistas sem repetir o registro que virou marco", () => {
    const t = at("2026-09-10", "09:15");
    const items = mergeConquests(
      [
        { id: "m1", achievedAt: t, title: "Primeira palavra", area: "COMUNICACAO", note: null, logId: "l1" },
        { id: "m2", achievedAt: manualMilestoneDate("2026-08-01"), title: "Andou de bicicleta", area: "MOTOR", note: null, logId: null },
      ],
      [
        { id: "l1", occurredAt: t, note: "Falou mamãe", authorId: "u1" },
        { id: "l2", occurredAt: at("2026-10-01", "09:15"), note: "Comeu brócolis", authorId: "u1" },
      ]
    );
    expect(items.map((i) => `${i.kind}:${i.id}`)).toEqual(["log:l2", "milestone:m1", "milestone:m2"]);
    expect(items[1]).toMatchObject({ kind: "milestone", logId: "l1" });
    expect(items[2]).toMatchObject({ kind: "milestone", logId: null });
    const months = groupByMonth(items);
    expect(months.map((m) => m.label)).toEqual(["outubro de 2026", "setembro de 2026", "agosto de 2026"]);
  });

  it("liga marco e registro pelo id, não pelo horário (dois registros no mesmo minuto)", () => {
    const t = at("2026-09-10", "14:30");
    const items = mergeConquests(
      [{ id: "mB", achievedAt: t, title: "Primeira palavra", area: "COMUNICACAO", note: null, logId: "lB" }],
      [
        { id: "lA", occurredAt: t, note: "Comeu sozinho", authorId: "u1" },
        { id: "lB", occurredAt: t, note: "Falou água", authorId: "u1" },
      ]
    );
    // o registro A continua aparecendo sozinho; o B aparece só como marco
    expect(items.map((i) => `${i.kind}:${i.id}`).sort()).toEqual(["log:lA", "milestone:mB"]);
    expect(items.find((i) => i.kind === "milestone")).toMatchObject({ logId: "lB" });
  });

  it("marco sem nome usa a área, nunca o texto da conquista", () => {
    expect(defaultMilestoneTitle("COMUNICACAO")).toBe("Conquista: Comunicação");
    expect(defaultMilestoneTitle("SONO")).toBe("Conquista: Sono");
    expect(defaultMilestoneTitle("OUTRO")).toBe("Conquista");
    expect(defaultMilestoneTitle("INVALIDA")).toBe("Conquista");
  });

  it("marco manual nunca coincide com horário HH:MM de um registro", () => {
    const d = manualMilestoneDate("2026-08-01");
    expect(d.getTime() % 60_000).not.toBe(0);
    expect(toLocalDateInput(d)).toBe("2026-08-01");
  });
});

describe("parseLogForm", () => {
  const common = { childId: "ckchild123", date: "2026-10-06", time: "10:00" };

  it("crise completa", () => {
    const r = parseLogForm(
      form({
        ...common,
        type: "CRISE",
        intensity: "3",
        durationMin: "20",
        location: "ESCOLA",
        "triggers[]": ["BARULHO", "INVENTADO", "ESPERA"],
        "helped[]": ["ABRACO"],
        antecedent: "  Tocou o sinal  ",
        behavior: "",
      }),
      NOW
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.childId).toBe("ckchild123");
    expect(r.id).toBeUndefined();
    expect(r.input).toMatchObject({
      type: "CRISE",
      intensity: 3,
      durationMin: 20,
      location: "ESCOLA",
      triggers: ["BARULHO", "ESPERA"],
      helped: ["ABRACO"],
      antecedent: "Tocou o sinal",
      behavior: null,
      mood: null,
      foods: [],
    });
    expect(r.input.occurredAt.toISOString()).toBe("2026-10-06T13:00:00.000Z");
  });

  it("crise exige intensidade e duração dentro da faixa", () => {
    expect(parseLogForm(form({ ...common, type: "CRISE" }), NOW)).toEqual({ ok: false, error: "Escolha a intensidade da crise" });
    expect(parseLogForm(form({ ...common, type: "CRISE", intensity: "4" }), NOW)).toMatchObject({ ok: false });
    expect(parseLogForm(form({ ...common, type: "CRISE", intensity: "2", durationMin: "9999" }), NOW)).toEqual({
      ok: false,
      error: "A duração deve ser um número de 0 a 720 minutos",
    });
    expect(parseLogForm(form({ ...common, type: "CRISE", intensity: "2", durationMin: "1.5" }), NOW)).toMatchObject({ ok: false });
  });

  it("recusa tipo inválido, criança inválida e data futura", () => {
    expect(parseLogForm(form({ ...common, type: "XPTO" }), NOW)).toMatchObject({ ok: false });
    expect(parseLogForm(form({ ...common, childId: "a b", type: "NOTA", note: "oi" }), NOW)).toMatchObject({ ok: false });
    expect(parseLogForm(form({ ...common, date: "2026-10-08", type: "NOTA", note: "oi" }), NOW)).toEqual({
      ok: false,
      error: "A data não pode ser depois de hoje.",
    });
    expect(parseLogForm(form({ ...common, date: "2026-02-31", type: "NOTA", note: "oi" }), NOW)).toEqual({
      ok: false,
      error: "Confira a data e a hora.",
    });
  });

  it("sono: acordou vira occurredAt e o intervalo é validado", () => {
    const ok = parseLogForm(
      form({
        childId: "c1",
        type: "SONO",
        sleepStartDate: "2026-10-05",
        sleepStartTime: "21:30",
        sleepEndDate: "2026-10-06",
        sleepEndTime: "06:45",
        wakings: "2",
        sleepQuality: "2",
      }),
      NOW
    );
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.input.occurredAt.getTime()).toBe(at("2026-10-06", "06:45").getTime());
      expect(ok.input.sleepStart?.getTime()).toBe(at("2026-10-05", "21:30").getTime());
      expect(ok.input.wakings).toBe(2);
      expect(ok.input.sleepQuality).toBe(2);
    }
    const bad = parseLogForm(
      form({
        childId: "c1",
        type: "SONO",
        sleepStartDate: "2026-10-06",
        sleepStartTime: "21:30",
        sleepEndDate: "2026-10-06",
        sleepEndTime: "06:45",
      }),
      NOW
    );
    expect(bad).toMatchObject({ ok: false });
    const wakings = parseLogForm(
      form({
        childId: "c1",
        type: "SONO",
        sleepStartDate: "2026-10-05",
        sleepStartTime: "21:30",
        sleepEndDate: "2026-10-06",
        sleepEndTime: "06:45",
        wakings: "31",
      }),
      NOW
    );
    expect(wakings).toEqual({ ok: false, error: "Despertares: use um número de 0 a 30" });
  });

  it("alimentação: lista de alimentos e alimento novo só quando marcado", () => {
    const r = parseLogForm(
      form({ ...common, type: "ALIMENTACAO", foodStatus: "POUCO", foods: "arroz, feijão", tryNew: "on", newFoods: "brócolis" }),
      NOW
    );
    expect(r.ok && r.input.foods).toEqual(["Arroz", "Feijão", "Brócolis"]);
    expect(r.ok && r.input.newFoods).toEqual(["Brócolis"]);

    const notChecked = parseLogForm(
      form({ ...common, type: "ALIMENTACAO", foodStatus: "BEM", foods: "arroz", newFoods: "brócolis" }),
      NOW
    );
    expect(notChecked.ok && notChecked.input.newFoods).toEqual([]);
    expect(notChecked.ok && notChecked.input.foods).toEqual(["Arroz"]);

    expect(parseLogForm(form({ ...common, type: "ALIMENTACAO", foodStatus: "BEM", tryNew: "on" }), NOW)).toMatchObject({
      ok: false,
    });
    expect(parseLogForm(form({ ...common, type: "ALIMENTACAO" }), NOW)).toEqual({ ok: false, error: "Conte como foi a refeição" });
  });

  it("conquista: texto obrigatório; marco exige área e, sem nome, usa a área como título", () => {
    expect(parseLogForm(form({ ...common, type: "CONQUISTA" }), NOW)).toEqual({ ok: false, error: "Conte qual foi a conquista" });
    expect(parseLogForm(form({ ...common, type: "CONQUISTA", note: "Dormiu sozinho", milestone: "on" }), NOW)).toMatchObject({
      ok: false,
    });
    const r = parseLogForm(
      form({ ...common, type: "CONQUISTA", note: "Dormiu sozinho a noite toda", milestone: "on", milestoneArea: "SONO" }),
      NOW
    );
    // o texto da conquista é cifrado: não pode virar título (texto puro) do marco
    expect(r.ok && r.input.milestone).toEqual({ area: "SONO", title: "Conquista: Sono" });
    expect(r.ok && r.input.note).toBe("Dormiu sozinho a noite toda");
    const titled = parseLogForm(
      form({ ...common, type: "CONQUISTA", note: "x", milestone: "on", milestoneArea: "SONO", milestoneTitle: "Dormiu sozinho" }),
      NOW
    );
    expect(titled.ok && titled.input.milestone?.title).toBe("Dormiu sozinho");
    const notMilestone = parseLogForm(form({ ...common, type: "CONQUISTA", note: "x", milestoneArea: "SONO" }), NOW);
    expect(notMilestone.ok && notMilestone.input.milestone).toBeNull();
  });

  it("saúde: precisa de sintoma ou anotação", () => {
    expect(parseLogForm(form({ ...common, type: "SAUDE" }), NOW)).toMatchObject({ ok: false });
    const r = parseLogForm(form({ ...common, type: "SAUDE", "healthTags[]": ["FEBRE", "CONVULSAO", "NADA"] }), NOW);
    expect(r.ok && r.input.healthTags).toEqual(["FEBRE", "CONVULSAO"]);
  });

  it("humor e anotação", () => {
    const h = parseLogForm(form({ ...common, type: "HUMOR", mood: "5", note: "Brincou muito" }), NOW);
    expect(h.ok && h.input.mood).toBe(5);
    expect(h.ok && h.input.note).toBe("Brincou muito");
    expect(parseLogForm(form({ ...common, type: "HUMOR", mood: "6" }), NOW)).toMatchObject({ ok: false });
    expect(parseLogForm(form({ ...common, type: "NOTA" }), NOW)).toEqual({ ok: false, error: "Escreva a anotação" });
  });

  it("edição carrega o id", () => {
    const r = parseLogForm(form({ ...common, id: "ckLog_1", type: "NOTA", note: "oi" }), NOW);
    expect(r.ok && r.id).toBe("ckLog_1");
  });
});

describe("outros formulários", () => {
  it("humor rápido", () => {
    expect(QUICK_MOOD_SCHEMA.safeParse({ childId: "c1", mood: "3" }).success).toBe(true);
    expect(QUICK_MOOD_SCHEMA.safeParse({ childId: "c1", mood: "0" }).success).toBe(false);
    const r = QUICK_MOOD_SCHEMA.safeParse({ childId: "c1", mood: "3", voltar: "https://evil.example" });
    expect(r.success && r.data.voltar).toBeUndefined();
  });

  it("alimento e marco", () => {
    expect(FOOD_ADD_SCHEMA.safeParse({ childId: "c1", name: "Banana", status: "ACEITA" }).success).toBe(true);
    expect(FOOD_ADD_SCHEMA.safeParse({ childId: "c1", name: "Banana", status: "TALVEZ" }).success).toBe(false);
    expect(MILESTONE_SCHEMA.safeParse({ childId: "c1", title: "Primeira palavra", area: "COMUNICACAO", date: "2026-10-01" }).success).toBe(
      true
    );
    expect(MILESTONE_SCHEMA.safeParse({ childId: "c1", title: "", area: "COMUNICACAO", date: "2026-10-01" }).success).toBe(false);
  });
});
