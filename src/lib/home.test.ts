import { describe, expect, it } from "vitest";
import { parseLocalDate, parseLocalDateTime } from "./dates";
import {
  EMERGENCY_NUMBERS,
  capitalize,
  crisesLabel,
  crisisTrend,
  currentPeriod,
  docsAlertText,
  docsNeedingAttention,
  dosesSummary,
  firstName,
  firstSteps,
  firstStepsOnTop,
  greetingFor,
  greetingLine,
  moreGroups,
  questionsText,
  routinesForNow,
  savedIdParam,
  shortcutsFor,
  todayLabel,
  type FirstStepsInput,
} from "./home-logic";

const at = (time: string, date = "2026-10-06") => parseLocalDateTime(date, time);

describe("saudação (hora de Brasília)", () => {
  it("bom dia das 5h às 11h59", () => {
    expect(greetingFor(at("05:00"))).toBe("Bom dia");
    expect(greetingFor(at("11:59"))).toBe("Bom dia");
  });
  it("boa tarde das 12h às 17h59", () => {
    expect(greetingFor(at("12:00"))).toBe("Boa tarde");
    expect(greetingFor(at("17:59"))).toBe("Boa tarde");
  });
  it("boa noite das 18h às 4h59", () => {
    expect(greetingFor(at("18:00"))).toBe("Boa noite");
    expect(greetingFor(at("23:30"))).toBe("Boa noite");
    expect(greetingFor(at("00:10"))).toBe("Boa noite");
    expect(greetingFor(at("04:59"))).toBe("Boa noite");
  });
  it("usa Brasília, não UTC (09:00 UTC = 06:00 em Brasília)", () => {
    expect(greetingFor(new Date("2026-10-06T09:00:00Z"))).toBe("Bom dia");
    // 02:00 UTC do dia 7 = 23:00 do dia 6 em Brasília
    expect(greetingFor(new Date("2026-10-07T02:00:00Z"))).toBe("Boa noite");
  });
  it("linha com o primeiro nome", () => {
    expect(greetingLine(at("08:00"), "Ana Paula Souza")).toBe("Bom dia, Ana");
    expect(greetingLine(at("20:00"), "  ")).toBe("Boa noite");
  });
});

describe("textos de data e nome", () => {
  it("data por extenso com inicial maiúscula", () => {
    expect(todayLabel(at("10:00", "2026-10-06"))).toBe("Terça-feira, 6 de outubro");
    // 23:30 de domingo em Brasília já é segunda em UTC
    expect(todayLabel(at("23:30", "2026-10-04"))).toBe("Domingo, 4 de outubro");
  });
  it("primeiro nome e capitalize", () => {
    expect(firstName(" Maria  Clara ")).toBe("Maria");
    expect(firstName(null)).toBe("");
    expect(capitalize("é hoje")).toBe("É hoje");
    expect(capitalize("")).toBe("");
  });
});

describe("período das rotinas", () => {
  it("manhã 5–12h, tarde 12–18h, noite 18–24h e 0–5h", () => {
    expect(currentPeriod(at("05:00"))).toBe("MANHA");
    expect(currentPeriod(at("11:59"))).toBe("MANHA");
    expect(currentPeriod(at("12:00"))).toBe("TARDE");
    expect(currentPeriod(at("17:59"))).toBe("TARDE");
    expect(currentPeriod(at("18:00"))).toBe("NOITE");
    expect(currentPeriod(at("02:00"))).toBe("NOITE");
    expect(currentPeriod(at("04:59"))).toBe("NOITE");
  });

  const routines = [
    { id: "1", title: "Hora do banho", kind: "ROTINA", period: "NOITE" },
    { id: "2", title: "Acordar", kind: "ROTINA", period: "MANHA" },
    { id: "3", title: "Dentista", kind: "HISTORIA", period: "QUALQUER" },
    { id: "4", title: "Lição, depois tablet", kind: "PRIMEIRO_DEPOIS", period: "QUALQUER" },
    { id: "5", title: "Arrumar a mochila", kind: "ROTINA", period: "MANHA" },
    { id: "6", title: "Ir ao mercado", kind: "ROTINA", period: "QUALQUER" },
    { id: "7", title: "Período estranho", kind: "ROTINA", period: "MADRUGADA" },
  ];

  it("só o período de agora ou qualquer hora, período exato primeiro", () => {
    expect(routinesForNow(routines, "MANHA").map((r) => r.id)).toEqual(["2", "5", "6", "7", "4", "3"]);
  });
  it("período desconhecido conta como qualquer hora", () => {
    expect(routinesForNow(routines, "NOITE").map((r) => r.id)).toEqual(["1", "6", "7", "4", "3"]);
  });
  it("sem nenhuma do período", () => {
    expect(routinesForNow([routines[0]], "TARDE")).toEqual([]);
    expect(routinesForNow([], "TARDE")).toEqual([]);
  });
});

describe("crises da semana", () => {
  it("menos crises", () => {
    expect(crisisTrend(2, 5)).toMatchObject({ diff: -3, direction: "down", arrow: "↓", tone: "pos", text: "3 a menos que na semana anterior" });
  });
  it("mais crises (sem alarme: amarelo, não vermelho)", () => {
    expect(crisisTrend(4, 3)).toMatchObject({ diff: 1, direction: "up", arrow: "↑", tone: "warn", text: "1 a mais que na semana anterior" });
  });
  it("igual", () => {
    expect(crisisTrend(2, 2)).toMatchObject({ direction: "same", text: "Igual à semana anterior" });
    expect(crisisTrend(2, 2).tone).toBeUndefined();
    expect(crisisTrend(0, 0).text).toBe("Nenhuma crise registrada nas duas últimas semanas");
  });
  it("rótulo", () => {
    expect(crisesLabel(0)).toBe("Nenhuma crise");
    expect(crisesLabel(1)).toBe("1 crise");
    expect(crisesLabel(3)).toBe("3 crises");
  });
});

describe("remédios, documentos e perguntas", () => {
  it("doses registradas", () => {
    expect(dosesSummary(2, 3)).toBe("2 de 3 registrados");
    expect(dosesSummary(0, 1)).toBe("0 de 1 registrado");
  });
  it("documentos", () => {
    expect(docsAlertText(1, 0)).toBe("1 documento vencido");
    expect(docsAlertText(2, 0)).toBe("2 documentos vencidos");
    expect(docsAlertText(0, 1)).toBe("1 documento vence nos próximos 30 dias");
    expect(docsAlertText(0, 3)).toBe("3 documentos vencem nos próximos 30 dias");
    expect(docsAlertText(1, 2)).toBe("1 documento vencido e 2 vencendo nos próximos 30 dias");
    expect(docsAlertText(0, 0)).toBe("");
  });
  it("documento vencido some quando outro do mesmo tipo, mais novo, ainda vale", () => {
    const now = at("10:00", "2026-10-06");
    const doc = (title: string, kind: string, expires: string | null, created: string) => ({
      title,
      kind,
      expiresAt: expires ? parseLocalDate(expires) : null,
      createdAt: parseLocalDate(created),
    });
    const docs = [
      doc("Receita julho", "RECEITA", "2026-07-31", "2026-07-01"),
      doc("Receita agosto", "RECEITA", "2026-08-31", "2026-08-01"),
      doc("Receita setembro", "RECEITA", "2026-09-30", "2026-09-01"),
      doc("Receita outubro", "RECEITA", "2026-12-31", "2026-10-01"),
      doc("Laudo antigo", "LAUDO", "2026-09-01", "2025-01-01"),
      doc("CIPTEA", "CIPTEA", "2026-10-20", "2025-10-20"),
      doc("Outro A", "OUTRO", "2026-09-01", "2026-01-01"),
      doc("Outro B", "OUTRO", null, "2026-05-01"),
    ];
    // 3 receitas antigas cobertas pela de outubro; laudo sem substituto; CIPTEA vencendo; "Outro" não cobre "Outro".
    expect(docsNeedingAttention(docs, now).map((d) => d.title)).toEqual(["Laudo antigo", "CIPTEA", "Outro A"]);
  });

  it("documento que vale por menos tempo (ou vencido) não cobre um vencido mais novo", () => {
    const now = at("10:00", "2026-10-06");
    const docs = [
      { title: "Nova vencida", kind: "RECEITA", expiresAt: parseLocalDate("2026-10-01"), issuedAt: parseLocalDate("2026-09-01") },
      { title: "Velha vencida", kind: "RECEITA", expiresAt: parseLocalDate("2026-08-01"), issuedAt: parseLocalDate("2026-07-01") },
    ];
    expect(docsNeedingAttention(docs, now).map((d) => d.title)).toEqual(["Nova vencida", "Velha vencida"]);
    // emitida antes do vencido: não é a renovação dele
    const old = [
      { title: "Vencida", kind: "LAUDO", expiresAt: parseLocalDate("2026-09-01"), issuedAt: parseLocalDate("2026-03-01") },
      { title: "Sem validade, mais antiga", kind: "LAUDO", expiresAt: null, issuedAt: parseLocalDate("2025-01-01") },
    ];
    expect(docsNeedingAttention(old, now).map((d) => d.title)).toEqual(["Vencida"]);
    const renewed = [old[0], { ...old[1], issuedAt: parseLocalDate("2026-09-15") }];
    expect(docsNeedingAttention(renewed, now)).toEqual([]);
  });

  it("perguntas", () => {
    expect(questionsText(1)).toBe("1 pergunta anotada para a próxima consulta");
    expect(questionsText(4)).toBe("4 perguntas anotadas para a próxima consulta");
  });
});

describe("primeiros passos", () => {
  const none: FirstStepsInput = {
    profileFilled: false,
    hasEvent: false,
    hasLog: false,
    hasRoutine: false,
    invitedSomeone: false,
    hasRecoveryCode: false,
    totpEnabled: false,
  };
  const all: FirstStepsInput = Object.fromEntries(Object.keys(none).map((k) => [k, true])) as FirstStepsInput;

  it("conta nova: 7 passos, nada feito, no topo", () => {
    const fs = firstSteps(none, { canEdit: true, childName: "Leo" });
    expect(fs.total).toBe(7);
    expect(fs.done).toBe(0);
    expect(fs.pct).toBe(0);
    expect(fs.visible).toBe(true);
    expect(fs.next?.key).toBe("FICHA");
    expect(fs.steps[0]).toMatchObject({ title: "Completar a ficha de Leo", href: "/crianca/editar" });
    expect(fs.steps.map((s) => s.href)).toEqual([
      "/crianca/editar",
      "/agenda/novo",
      "/diario",
      "/rotinas",
      "/familia",
      "/seguranca",
      "/seguranca",
    ]);
    expect(firstStepsOnTop(fs)).toBe(true);
  });

  it("cada sinal marca o passo certo", () => {
    const fs = firstSteps({ ...none, hasLog: true, totpEnabled: true }, { canEdit: true, childName: "Leo" });
    expect(fs.steps.filter((s) => s.done).map((s) => s.key)).toEqual(["DIARIO", "DUAS_ETAPAS"]);
    expect(fs.next?.key).toBe("FICHA");
  });

  it("com 3 ou mais feitos sai do topo, mas continua visível", () => {
    const fs = firstSteps({ ...none, profileFilled: true, hasEvent: true, hasLog: true }, { canEdit: true, childName: "Leo" });
    expect(fs.done).toBe(3);
    expect(fs.visible).toBe(true);
    expect(firstStepsOnTop(fs)).toBe(false);
  });

  it("some quando 6 de 7 estão feitos", () => {
    const five = firstSteps({ ...all, totpEnabled: false, invitedSomeone: false }, { canEdit: true, childName: "Leo" });
    expect(five.done).toBe(5);
    expect(five.visible).toBe(true);
    const six = firstSteps({ ...all, totpEnabled: false }, { canEdit: true, childName: "Leo" });
    expect(six.done).toBe(6);
    expect(six.visible).toBe(false);
    const seven = firstSteps(all, { canEdit: true, childName: "Leo" });
    expect(seven).toMatchObject({ done: 7, pct: 100, visible: false, next: null });
  });

  it("quem só visualiza vê só os passos da própria conta", () => {
    const fs = firstSteps(none, { canEdit: false, childName: "Leo" });
    expect(fs.steps.map((s) => s.key)).toEqual(["RECUPERACAO", "DUAS_ETAPAS"]);
    expect(fs.visible).toBe(true);
    expect(firstStepsOnTop(fs)).toBe(false);
    expect(firstSteps({ ...none, hasRecoveryCode: true }, { canEdit: false, childName: "Leo" }).visible).toBe(true);
    expect(firstSteps({ ...none, hasRecoveryCode: true, totpEnabled: true }, { canEdit: false, childName: "Leo" }).visible).toBe(false);
  });

  it("sem nome da criança", () => {
    const fs = firstSteps(none, { canEdit: true, childName: " " });
    expect(fs.steps[0].title).toBe("Completar a ficha da criança");
    expect(fs.steps[3].hint).toBe("Ajuda a criança a saber o que vem agora.");
  });
});

describe("atalhos", () => {
  it("quem edita vê os 6, na ordem", () => {
    expect(shortcutsFor(true).map((s) => s.href)).toEqual([
      "/diario/novo?tipo=CRISE",
      "/diario/novo?tipo=SONO",
      "/diario/novo?tipo=ALIMENTACAO",
      "/diario/novo?tipo=CONQUISTA",
      "/rotinas",
      "/relatorios",
    ]);
  });
  it("quem só visualiza vê só os de leitura", () => {
    expect(shortcutsFor(false).map((s) => s.label)).toEqual(["Rotina", "Relatório"]);
  });
});

describe("parâmetro ?salvo", () => {
  it("aceita id e recusa o resto", () => {
    expect(savedIdParam("cm1abc_DEF-2")).toBe("cm1abc_DEF-2");
    expect(savedIdParam(["cm1", "x"])).toBe("cm1");
    expect(savedIdParam(undefined)).toBeNull();
    expect(savedIdParam("")).toBeNull();
    expect(savedIdParam("../x")).toBeNull();
    expect(savedIdParam("a".repeat(41))).toBeNull();
  });
});

describe("emergência", () => {
  it("SAMU, Bombeiros e CVV", () => {
    expect(EMERGENCY_NUMBERS.map((n) => `${n.number} ${n.name}`)).toEqual(["192 SAMU", "193 Bombeiros", "188 CVV"]);
  });
});

describe("menu Mais", () => {
  const hrefs = (groups: ReturnType<typeof moreGroups>) => groups.flatMap((g) => g.items.map((i) => i.href));

  it("todos os grupos e rotas para quem edita", () => {
    const groups = moreGroups({ canEdit: true, childName: "Leo", totpEnabled: false });
    expect(groups.map((g) => g.title)).toEqual([
      "Criança",
      "Saúde",
      "Diário",
      "Relatórios",
      "Direitos e informação",
      "Você",
      "Família",
      "Conta",
    ]);
    expect(hrefs(groups)).toEqual([
      "/crianca",
      "/crianca/cartao",
      "/crianca/nova",
      "/saude",
      "/saude/medicacoes",
      "/saude/documentos",
      "/saude/equipe",
      "/saude/perguntas",
      "/padroes",
      "/diario/alimentos",
      "/diario/conquistas",
      "/relatorios",
      "/relatorios/compartilhar",
      "/direitos",
      "/direitos/modelos",
      "/aprender",
      "/sinais",
      "/cuidar",
      "/cuidar/respirar",
      "/familia",
      "/agenda/assinar",
      "/seguranca",
    ]);
    expect(groups[0].items[0].subtitle).toBe("Tudo sobre Leo num lugar só");
    // mesmos nomes das telas de destino
    const titleOf = (href: string) => groups.flatMap((g) => g.items).find((i) => i.href === href)!.title;
    expect(titleOf("/diario/alimentos")).toBe("Seletividade alimentar");
    expect(titleOf("/saude/equipe")).toBe("Equipe");
    expect(titleOf("/saude/medicacoes")).toBe("Medicações");
    expect(titleOf("/agenda/assinar")).toBe("Agenda no celular");
    expect(groups.every((g) => g.items.every((i) => i.emoji && i.title && i.subtitle))).toBe(true);
  });

  it("quem só visualiza não vê criar/compartilhar", () => {
    const h = hrefs(moreGroups({ canEdit: false, childName: null, totpEnabled: false }));
    expect(h).not.toContain("/crianca/nova");
    expect(h).not.toContain("/relatorios/compartilhar");
    expect(h).not.toContain("/agenda/assinar");
    expect(h).toContain("/crianca");
    expect(h).toContain("/seguranca");
  });

  it("subtítulo da segurança acompanha a verificação em duas etapas", () => {
    const sub = (totpEnabled: boolean) =>
      moreGroups({ canEdit: true, totpEnabled }).find((g) => g.key === "conta")!.items[0].subtitle;
    expect(sub(true)).toBe("Verificação em duas etapas ativada");
    expect(sub(false)).toContain("verificação em duas etapas");
  });

  it("sem criança cadastrada a ficha tem subtítulo genérico", () => {
    expect(moreGroups({ canEdit: true, childName: "  ", totpEnabled: false })[0].items[0].subtitle).toBe(
      "Gostos, o que acalma, comunicação"
    );
  });
});
