import { describe, expect, it } from "vitest";
import {
  MAX_STEPS,
  STEP_TEXT_MAX,
  clampRun,
  completionsLabel,
  countCompletions,
  duplicateTitle,
  formatRemaining,
  groupRoutines,
  isDuplicateRun,
  isSafeId,
  nextPendingIndex,
  parseRoutineForm,
  parseSteps,
  recentWindowStart,
  runInputSchema,
  speechText,
  stepCountLabel,
  timerFraction,
  toStepRows,
  totalMinutes,
} from "./routines";
import { ROUTINE_TEMPLATES, findTemplate, templatesByKind } from "./routine-templates";
import { ALL_ROUTINE_EMOJIS, EMOJI_CATEGORIES, emojiLabel, isCuratedEmoji, isRoutineEmoji, searchEmojis } from "./routine-emojis";

const step = (text: string, emoji = "⭐", minutes: unknown = null) => ({ emoji, text, minutes });

describe("parseSteps", () => {
  it("aceita uma lista válida (JSON) e normaliza espaços", () => {
    const r = parseSteps(JSON.stringify([step("  Escovar   os\n dentes "), step("Dormir", "🛏️", 5)]), "ROTINA");
    expect(r).toEqual({
      ok: true,
      steps: [
        { emoji: "⭐", text: "Escovar os dentes", minutes: null },
        { emoji: "🛏️", text: "Dormir", minutes: 5 },
      ],
    });
  });

  it("recusa JSON quebrado e o que não é lista", () => {
    expect(parseSteps("{oops", "ROTINA").ok).toBe(false);
    expect(parseSteps(JSON.stringify({ a: 1 }), "ROTINA").ok).toBe(false);
    expect(parseSteps(42, "ROTINA").ok).toBe(false);
  });

  it("exige de 1 a 20 passos", () => {
    const zero = parseSteps("[]", "ROTINA");
    expect(zero.ok).toBe(false);
    if (!zero.ok) expect(zero.error).toMatch(/pelo menos 1 passo/);
    const many = Array.from({ length: MAX_STEPS + 1 }, (_, i) => step(`Passo ${i}`));
    const r = parseSteps(many, "ROTINA");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/no máximo 20/);
    expect(parseSteps(many.slice(0, MAX_STEPS), "ROTINA").ok).toBe(true);
  });

  it("Primeiro/Depois tem exatamente 2 cartões", () => {
    expect(parseSteps([step("Lição")], "PRIMEIRO_DEPOIS").ok).toBe(false);
    expect(parseSteps([step("a"), step("b"), step("c")], "PRIMEIRO_DEPOIS").ok).toBe(false);
    expect(parseSteps([step("Lição"), step("Tablet")], "PRIMEIRO_DEPOIS").ok).toBe(true);
  });

  it("mensagens citam o passo, a página ou o cartão certo", () => {
    const a = parseSteps([step("ok"), step("   ")], "ROTINA");
    expect(!a.ok && a.error).toBe("Escreva o texto do passo 2.");
    const b = parseSteps([step("ok"), step("x", "abc")], "HISTORIA");
    expect(!b.ok && b.error).toBe("Escolha um emoji para a página 2.");
    const d = parseSteps([step("ok"), step("x", "⭐", 0)], "ROTINA");
    expect(!d.ok && d.error).toMatch(/^O tempo do passo 2 precisa/);
    const c = parseSteps([step("ok"), step("")], "PRIMEIRO_DEPOIS");
    expect(!c.ok && c.error).toBe("Escreva o texto do cartão “Depois”.");
  });

  it("limita o texto a 80 letras", () => {
    expect(parseSteps([step("a".repeat(STEP_TEXT_MAX))], "ROTINA").ok).toBe(true);
    const r = parseSteps([step("a".repeat(STEP_TEXT_MAX + 1))], "ROTINA");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/80 letras/);
  });

  it("recusa emoji inválido ou texto no lugar do emoji", () => {
    expect(parseSteps([step("x", "")], "ROTINA").ok).toBe(false);
    expect(parseSteps([step("x", "oi")], "ROTINA").ok).toBe(false);
    expect(parseSteps([step("x", "🦖🦖")], "ROTINA").ok).toBe(false);
    expect(parseSteps([{ text: "x" }], "ROTINA").ok).toBe(false);
    expect(parseSteps([null], "ROTINA").ok).toBe(false);
  });

  it("minutos: opcionais, inteiros de 1 a 120; aceita texto numérico", () => {
    expect(parseSteps([step("x", "⭐", "")], "ROTINA")).toMatchObject({ ok: true, steps: [{ minutes: null }] });
    expect(parseSteps([step("x", "⭐", "15")], "ROTINA")).toMatchObject({ ok: true, steps: [{ minutes: 15 }] });
    for (const bad of [0, 121, 1.5, "abc", -3]) {
      const r = parseSteps([step("x", "⭐", bad)], "ROTINA");
      expect(r.ok, String(bad)).toBe(false);
    }
  });

  it("descarta minutos em histórias e Primeiro/Depois", () => {
    expect(parseSteps([step("x", "⭐", 5)], "HISTORIA")).toMatchObject({ ok: true, steps: [{ minutes: null }] });
    expect(parseSteps([step("a", "⭐", 5), step("b", "⭐", 3)], "PRIMEIRO_DEPOIS")).toMatchObject({
      ok: true,
      steps: [{ minutes: null }, { minutes: null }],
    });
  });

  it("toStepRows numera as posições a partir de 0", () => {
    expect(toStepRows([{ emoji: "⭐", text: "a", minutes: null }, { emoji: "🛏️", text: "b", minutes: 2 }])).toEqual([
      { position: 0, emoji: "⭐", text: "a", minutes: null },
      { position: 1, emoji: "🛏️", text: "b", minutes: 2 },
    ]);
    expect(totalMinutes([{ minutes: 2 }, { minutes: null }, { minutes: 10 }])).toBe(12);
  });
});

describe("parseRoutineForm", () => {
  const base = { title: "Hora do banho", kind: "ROTINA", steps: JSON.stringify([step("Banho", "🛁")]) };

  it("usa período e emoji padrão quando faltam", () => {
    const r = parseRoutineForm(base);
    expect(r).toMatchObject({ ok: true, data: { title: "Hora do banho", period: "QUALQUER", emoji: "🌞", kind: "ROTINA" } });
  });

  it("valida título, tipo, período e emoji", () => {
    expect(parseRoutineForm({ ...base, title: "   " }).ok).toBe(false);
    expect(parseRoutineForm({ ...base, title: "a".repeat(61) }).ok).toBe(false);
    expect(parseRoutineForm({ ...base, kind: "OUTRO" }).ok).toBe(false);
    expect(parseRoutineForm({ ...base, period: "MADRUGADA" }).ok).toBe(false);
    expect(parseRoutineForm({ ...base, emoji: "x" }).ok).toBe(false);
    expect(parseRoutineForm({ ...base, id: "../etc" }).ok).toBe(false);
    expect(parseRoutineForm({ ...base, steps: undefined }).ok).toBe(false);
  });

  it("aplica as regras dos passos conforme o tipo", () => {
    const r = parseRoutineForm({ ...base, kind: "PRIMEIRO_DEPOIS" });
    expect(r.ok).toBe(false);
  });
});

describe("títulos e rótulos", () => {
  it("duplicateTitle não passa de 60 letras nem acumula “(cópia)”", () => {
    expect(duplicateTitle("Hora do banho")).toBe("Hora do banho (cópia)");
    expect(duplicateTitle("Hora do banho (cópia)")).toBe("Hora do banho (cópia)");
    const long = duplicateTitle("a".repeat(60));
    expect(long.length).toBeLessThanOrEqual(60);
    expect(long.endsWith(" (cópia)")).toBe(true);
  });

  it("stepCountLabel usa a palavra certa", () => {
    expect(stepCountLabel("ROTINA", 1)).toBe("1 passo");
    expect(stepCountLabel("ROTINA", 5)).toBe("5 passos");
    expect(stepCountLabel("HISTORIA", 8)).toBe("8 páginas");
    expect(stepCountLabel("PRIMEIRO_DEPOIS", 2)).toBe("2 cartões");
  });

  it("completionsLabel", () => {
    expect(completionsLabel("ROTINA", 0)).toBe("Ainda não foi concluída nos últimos 7 dias");
    expect(completionsLabel("ROTINA", 1)).toBe("Concluída 1 vez nos últimos 7 dias");
    expect(completionsLabel("HISTORIA", 3)).toBe("Lida 3 vezes nos últimos 7 dias");
  });
});

describe("conclusões", () => {
  it("janela dos últimos 7 dias começa à meia-noite de Brasília de 6 dias atrás", () => {
    // 07/10/2026 09:00 em Brasília (12:00 UTC)
    const now = new Date("2026-10-07T12:00:00Z");
    expect(recentWindowStart(now).toISOString()).toBe("2026-10-01T03:00:00.000Z");
    // 00:30 de 08/10 em Brasília ainda é 07/10 em UTC… mas o dia local é 08/10
    const lateNight = new Date("2026-10-08T03:30:00Z");
    expect(recentWindowStart(lateNight, 1).toISOString()).toBe("2026-10-08T03:00:00.000Z");
  });

  it("countCompletions conta por rotina dentro da janela [from, to)", () => {
    const from = new Date("2026-10-01T03:00:00Z");
    const to = new Date("2026-10-08T03:00:00Z");
    const runs = [
      { routineId: "a", completedAt: new Date("2026-10-01T03:00:00Z") }, // na borda: conta
      { routineId: "a", completedAt: new Date("2026-10-05T10:00:00Z") },
      { routineId: "b", completedAt: new Date("2026-10-01T02:59:59Z") }, // antes: não conta
      { routineId: "b", completedAt: new Date("2026-10-08T03:00:00Z") }, // fim exclusivo
      { routineId: "c", completedAt: new Date("2026-10-07T23:00:00Z") },
    ];
    const m = countCompletions(runs, from, to);
    expect(m.get("a")).toBe(2);
    expect(m.get("b")).toBeUndefined();
    expect(m.get("c")).toBe(1);
  });

  it("clampRun ajusta o que veio do aparelho ao total real", () => {
    expect(clampRun(5, 3)).toEqual({ stepsDone: 3, stepsTotal: 3 });
    expect(clampRun(-1, 3)).toEqual({ stepsDone: 0, stepsTotal: 3 });
    expect(clampRun(2.7, 4)).toEqual({ stepsDone: 2, stepsTotal: 4 });
    expect(clampRun(Number.NaN, 4)).toEqual({ stepsDone: 4, stepsTotal: 4 });
  });

  it("isDuplicateRun ignora toque repetido em menos de 1 minuto", () => {
    const now = new Date("2026-10-07T12:00:00Z");
    expect(isDuplicateRun(null, now)).toBe(false);
    expect(isDuplicateRun(new Date("2026-10-07T11:59:30Z"), now)).toBe(true);
    expect(isDuplicateRun(new Date("2026-10-07T11:58:59Z"), now)).toBe(false);
    expect(isDuplicateRun(new Date("2026-10-07T12:00:10Z"), now)).toBe(false); // relógio adiantado: não bloqueia
  });

  it("runInputSchema valida id e número de passos", () => {
    expect(runInputSchema.safeParse({ routineId: "ckabc123", stepsDone: 3 }).success).toBe(true);
    expect(runInputSchema.safeParse({ routineId: "a b", stepsDone: 3 }).success).toBe(false);
    expect(runInputSchema.safeParse({ routineId: "abc", stepsDone: 21 }).success).toBe(false);
    expect(runInputSchema.safeParse({ routineId: "abc", stepsDone: "3" }).success).toBe(false);
    expect(isSafeId("ckabc_12-3")).toBe(true);
    expect(isSafeId("x".repeat(65))).toBe(false);
  });
});

describe("groupRoutines", () => {
  it("agrupa rotinas por período e depois histórias e Primeiro/Depois", () => {
    const list = [
      { id: "1", kind: "HISTORIA", period: "QUALQUER", title: "Dentista" },
      { id: "2", kind: "ROTINA", period: "NOITE", title: "Hora de dormir" },
      { id: "3", kind: "ROTINA", period: "MANHA", title: "Rotina da manhã" },
      { id: "4", kind: "ROTINA", period: "NOITE", title: "Banho" },
      { id: "5", kind: "PRIMEIRO_DEPOIS", period: "TARDE", title: "Lição" },
      { id: "6", kind: "ROTINA", period: "???", title: "Sem período" },
    ];
    const groups = groupRoutines(list);
    expect(groups.map((g) => g.key)).toEqual(["ROTINA-MANHA", "ROTINA-NOITE", "ROTINA-QUALQUER", "HISTORIA", "PRIMEIRO_DEPOIS"]);
    expect(groups[1].items.map((r) => r.title)).toEqual(["Banho", "Hora de dormir"]);
    expect(groups[2].items.map((r) => r.id)).toEqual(["6"]);
    expect(groupRoutines([])).toEqual([]);
  });
});

describe("modo criança", () => {
  it("speechText lê o passo e, no Primeiro/Depois, os dois cartões", () => {
    const steps = [{ text: "Fazer a lição" }, { text: "Usar o tablet" }];
    expect(speechText("ROTINA", steps, 1)).toBe("Usar o tablet");
    expect(speechText("PRIMEIRO_DEPOIS", steps, 0)).toBe("Primeiro: Fazer a lição. Depois: Usar o tablet.");
    expect(speechText("PRIMEIRO_DEPOIS", steps, 1)).toBe("Agora: Usar o tablet.");
    expect(speechText("ROTINA", steps, 9)).toBe("");
  });

  it("nextPendingIndex encontra o próximo passo não feito (dando a volta)", () => {
    expect(nextPendingIndex([true, false, false], 0)).toBe(1);
    expect(nextPendingIndex([false, true, true], 2)).toBe(0);
    expect(nextPendingIndex([true, true, true], 1)).toBe(-1);
  });

  it("timerFraction e formatRemaining", () => {
    expect(timerFraction(0, 2)).toBe(0);
    expect(timerFraction(60_000, 2)).toBe(0.5);
    expect(timerFraction(999_999, 2)).toBe(1);
    expect(formatRemaining(125_000)).toBe("2:05");
    expect(formatRemaining(400)).toBe("0:01");
    expect(formatRemaining(-5)).toBe("0:00");
  });
});

describe("modelos prontos", () => {
  it("tem pelo menos 10 modelos com chaves únicas e todos os tipos", () => {
    expect(ROUTINE_TEMPLATES.length).toBeGreaterThanOrEqual(10);
    expect(new Set(ROUTINE_TEMPLATES.map((t) => t.key)).size).toBe(ROUTINE_TEMPLATES.length);
    const kinds = new Set(ROUTINE_TEMPLATES.map((t) => t.kind));
    expect([...kinds].sort()).toEqual(["HISTORIA", "PRIMEIRO_DEPOIS", "ROTINA"]);
    expect(templatesByKind().every((g) => g.items.length > 0)).toBe(true);
  });

  it("cada modelo passa na mesma validação do formulário", () => {
    for (const t of ROUTINE_TEMPLATES) {
      const r = parseRoutineForm({ title: t.title, kind: t.kind, period: t.period, emoji: t.emoji, steps: JSON.stringify(t.steps) });
      expect(r.ok, t.key).toBe(true);
      if (r.ok) expect(r.data.steps).toEqual(t.steps.map((s) => ({ ...s, minutes: t.kind === "ROTINA" ? s.minutes : null })));
    }
  });

  it("usa só emojis do seletor (para dar para trocar depois)", () => {
    for (const t of ROUTINE_TEMPLATES) {
      expect(isCuratedEmoji(t.emoji), `${t.key}: ${t.emoji}`).toBe(true);
      for (const s of t.steps) expect(isCuratedEmoji(s.emoji), `${t.key}: ${s.emoji}`).toBe(true);
    }
  });

  it("findTemplate", () => {
    expect(findTemplate("dentista")?.kind).toBe("HISTORIA");
    expect(findTemplate("nao-existe")).toBeUndefined();
  });
});

describe("emojis", () => {
  it("tem cerca de 100 emojis em 10 categorias, sem repetir", () => {
    expect(EMOJI_CATEGORIES.length).toBe(10);
    const all = EMOJI_CATEGORIES.flatMap((c) => c.items.map((i) => i.emoji));
    expect(new Set(all).size).toBe(all.length);
    expect(ALL_ROUTINE_EMOJIS.length).toBeGreaterThanOrEqual(100);
    expect(emojiLabel("🪥")).toBe("escova de dentes");
  });

  it("isRoutineEmoji aceita um emoji (curado ou colado) e recusa o resto", () => {
    for (const ok of ["⭐", "👩‍🏫", "🦖", "👍🏽", "🇧🇷", "✏️"]) expect(isRoutineEmoji(ok), ok).toBe(true);
    for (const bad of ["", "a", "1", "🦖🦖", "oi 🦖", "#", 5, null]) expect(isRoutineEmoji(bad), String(bad)).toBe(false);
  });

  it("searchEmojis ignora acento e maiúsculas", () => {
    expect(searchEmojis("AGUA").map((e) => e.emoji)).toContain("💧");
    expect(searchEmojis("onibus").map((e) => e.emoji)).toContain("🚌");
    expect(searchEmojis("   ")).toEqual([]);
  });
});
