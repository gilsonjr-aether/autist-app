import { describe, expect, it } from "vitest";
import { RIGHT_STATUS } from "@/lib/constants";
import {
  EDUCATIONAL_NOTE,
  OFFICIAL_SOURCE_HOSTS,
  REVIEW_NOTE,
  blocksText,
  countWords,
  normalizeSearch,
  type Block,
  type Source,
} from "./types";
import {
  RIGHTS,
  RIGHT_CATEGORIES,
  getRight,
  isRightKey,
  isRightStatus,
  progressSentence,
  rightsByCategory,
  summarizeProgress,
} from "./rights";
import { ARTICLES, articleWordCount, getArticle, otherArticles, readingMinutes, searchArticles } from "./articles";
import { BLANK, LETTERS, emptyLetterData, formatLongDate, getLetter, lettersForRight, type LetterData } from "./letters";
import {
  EVALUATION_LAW_NOTE,
  EVALUATION_STEPS,
  REGRESSION_ADVICE,
  REGRESSION_SIGN,
  SIGNS_GUIDANCE,
  SIGN_BANDS,
  SIGN_SOURCES,
  ageBandNote,
  allSignIds,
  bandForAge,
  groupMarkedSigns,
  isSignBandKey,
} from "./signs";

/** Rotas do app que o conteúdo pode citar (docs/ARCHITECTURE.md). */
const APP_ROUTES = [
  /^\/$/,
  /^\/agenda(\/novo)?$/,
  /^\/diario(\/novo\?tipo=[A-Z]+|\/alimentos|\/conquistas)?$/,
  /^\/padroes$/,
  /^\/rotinas(\/nova)?$/,
  /^\/crianca(\/editar|\/cartao)?$/,
  /^\/saude(\/medicacoes|\/documentos|\/equipe|\/perguntas)?$/,
  /^\/relatorios$/,
  /^\/direitos(\/modelos)?$/,
  /^\/direitos\/modelos\/[a-z-]+$/,
  /^\/direitos\/[a-z-]+$/,
  /^\/aprender(\/[a-z-]+)?$/,
  /^\/sinais$/,
  /^\/cuidar(\/respirar)?$/,
  /^\/familia$/,
];

function expectInternalRoute(href: string) {
  expect(href.startsWith("/"), href).toBe(true);
  expect(href.startsWith("//"), href).toBe(false);
  expect(APP_ROUTES.some((r) => r.test(href)), `rota desconhecida: ${href}`).toBe(true);
  // links para modelos e direitos precisam existir
  const letter = href.match(/^\/direitos\/modelos\/([a-z-]+)$/);
  if (letter) expect(getLetter(letter[1]), href).toBeDefined();
  const right = href.match(/^\/direitos\/([a-z-]+)$/);
  if (right && right[1] !== "modelos") expect(getRight(right[1]), href).toBeDefined();
  const article = href.match(/^\/aprender\/([a-z-]+)$/);
  if (article) expect(getArticle(article[1]), href).toBeDefined();
}

function expectOfficialSources(sources: readonly Source[], where: string) {
  expect(sources.length, where).toBeGreaterThan(0);
  for (const s of sources) {
    const url = new URL(s.url);
    expect(url.protocol, `${where}: ${s.url}`).toBe("https:");
    expect((OFFICIAL_SOURCE_HOSTS as readonly string[]).includes(url.hostname), `${where}: fonte não oficial ${s.url}`).toBe(true);
    expect(s.label.trim().length).toBeGreaterThan(3);
  }
}

/** Promessas e indicações que o app nunca faz. */
const FORBIDDEN = [/\bcura\b(?!”)/i, /garantimos/i, /dose de/i, /tome \d/i, /\bpontua(ção|r)\b/i];

describe("textos comuns", () => {
  it("avisos fixos", () => {
    expect(REVIEW_NOTE).toBe("Conteúdo revisado em outubro de 2026 — confirme nos canais oficiais.");
    expect(EDUCATIONAL_NOTE).toBe("Conteúdo educativo — revisão profissional pendente");
  });

  it("busca sem acento e sem diferenciar maiúsculas", () => {
    expect(normalizeSearch("  Saúde   MENTAL ")).toBe("saude mental");
    expect(normalizeSearch("Comunicação")).toBe("comunicacao");
  });

  it("conta palavras ignorando pontuação solta", () => {
    expect(countWords("Olá, mundo — tudo bem?")).toBe(4);
    const blocks: Block[] = [
      { type: "h2", text: "Um título" },
      { type: "ul", items: ["dois itens", "aqui"] },
      { type: "tip", title: "Dica", text: "curta" },
      { type: "cta", href: "/rotinas", label: "Abrir rotinas" },
    ];
    expect(countWords(blocksText(blocks))).toBe(9);
  });
});

describe("guia de direitos", () => {
  it("tem os 15 direitos pedidos, com chaves únicas e estáveis", () => {
    expect(RIGHTS).toHaveLength(15);
    const keys = RIGHTS.map((r) => r.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(k).toMatch(/^[a-z0-9-]+$/);
    // chaves gravadas em RightProgress.rightKey — não podem mudar
    expect(keys).toEqual([
      "lei-berenice-piana",
      "ciptea",
      "bpc-loas",
      "plano-de-saude",
      "terapias-sus",
      "matricula-escolar",
      "profissional-de-apoio",
      "pei-e-aee",
      "atendimento-prioritario",
      "isencao-ipi-veiculo",
      "isencao-ipva",
      "passe-livre",
      "meia-entrada",
      "horario-especial-servidor",
      "saude-mental-apoio-familia",
    ]);
  });

  it("cada direito tem todos os campos preenchidos e fontes oficiais", () => {
    for (const r of RIGHTS) {
      expect(r.title.length, r.key).toBeGreaterThan(5);
      expect(r.summary.length, r.key).toBeGreaterThan(20);
      expect(r.whoCanGet.length, r.key).toBeGreaterThan(20);
      expect(r.steps.length, r.key).toBeGreaterThanOrEqual(3);
      expect(r.documents.length, r.key).toBeGreaterThan(0);
      expect(r.whereToGo.length, r.key).toBeGreaterThan(10);
      expect(r.ifDenied.length, r.key).toBeGreaterThan(0);
      expect(r.legalBasis.length, r.key).toBeGreaterThan(10);
      expect(RIGHT_CATEGORIES.some((c) => c.value === r.category), r.key).toBe(true);
      expectOfficialSources(r.sources, r.key);
      for (const l of r.appLinks ?? []) expectInternalRoute(l.href);
      for (const slug of r.relatedArticles ?? []) expect(getArticle(slug), `${r.key} → ${slug}`).toBeDefined();
    }
  });

  it("cita as leis certas nos itens principais", () => {
    expect(getRight("lei-berenice-piana")!.legalBasis).toContain("12.764/2012");
    expect(getRight("ciptea")!.legalBasis).toContain("13.977/2020");
    expect(getRight("bpc-loas")!.legalBasis).toContain("8.742/1993");
    expect(getRight("bpc-loas")!.whoCanGet).toMatch(/em regra/i);
    expect(getRight("bpc-loas")!.whoCanGet).toContain("1/4 do salário mínimo");
    expect(getRight("plano-de-saude")!.steps.join(" ")).toContain("0800 701 9656");
    expect(getRight("matricula-escolar")!.legalBasis).toContain("13.146/2015");
    expect(getRight("atendimento-prioritario")!.legalBasis).toContain("10.048/2000");
    expect(getRight("isencao-ipi-veiculo")!.legalBasis).toContain("8.989/1995");
    expect(getRight("isencao-ipi-veiculo")!.steps.join(" ")).toContain("SISEN");
    expect(getRight("passe-livre")!.legalBasis).toContain("8.899/1994");
    expect(getRight("meia-entrada")!.legalBasis).toContain("12.933/2013");
    expect(getRight("horario-especial-servidor")!.legalBasis).toContain("art. 98");
    expect(getRight("horario-especial-servidor")!.legalBasis).toContain("13.370/2016");
  });

  it("agrupa por categoria sem perder nenhum direito", () => {
    const groups = rightsByCategory();
    expect(groups.flatMap((g) => g.rights)).toHaveLength(RIGHTS.length);
    expect(groups[0].category.value).toBe("BASE");
  });

  it("valida chave e status", () => {
    expect(isRightKey("ciptea")).toBe(true);
    expect(isRightKey("nao-existe")).toBe(false);
    expect(isRightKey(undefined)).toBe(false);
    for (const s of RIGHT_STATUS) expect(isRightStatus(s.value)).toBe(true);
    expect(isRightStatus("APROVADO")).toBe(false);
  });

  it("resume o acompanhamento ignorando chaves antigas e status inválidos", () => {
    const s = summarizeProgress([
      { rightKey: "ciptea", status: "CONCLUIDO" },
      { rightKey: "bpc-loas", status: "EM_ANDAMENTO" },
      { rightKey: "plano-de-saude", status: "EM_ANDAMENTO" },
      { rightKey: "passe-livre", status: "NEGADO" },
      { rightKey: "meia-entrada", status: "NAO_INICIADO" },
      { rightKey: "chave-removida", status: "CONCLUIDO" },
      { rightKey: "isencao-ipva", status: "QUALQUER" },
    ]);
    expect(s).toEqual({ total: 15, active: 3, inProgress: 2, done: 1, denied: 1, pct: 20 });
    expect(progressSentence(s)).toBe("3 de 15 em andamento ou conseguidos");
    expect(progressSentence(summarizeProgress([]))).toBe("Nenhum dos 15 direitos em andamento ainda");
  });
});

describe("modelos de documento", () => {
  const full: LetterData = {
    childName: "Pedro Henrique Souza",
    childShortName: "Pedrinho",
    birthDate: "10/03/2020",
    age: "6 anos e 6 meses",
    school: "EM Monteiro Lobato",
    schoolGrade: "1º ano",
    parentName: "Ana Souza",
    todayLong: "7 de outubro de 2026",
    diagnosisStatus: "DIAGNOSTICADO",
    communication: "Fala poucas palavras",
    healthPlan: "Plano Exemplo 123456",
    likes: "Dinossauros e trens",
    dislikes: "Barulho de secador",
    sensory: "Busca pressão forte",
    calming: "Abafador de ruído",
    communicationTips: "Frases curtas e figuras",
    allergies: "Nenhuma conhecida",
  };

  it("tem os 5 modelos, com chaves únicas e direitos existentes", () => {
    expect(LETTERS.map((l) => l.key)).toEqual([
      "escola-pei-apoio",
      "requerimento-plano-terapias",
      "negativa-plano-por-escrito",
      "carta-apresentacao-escola",
      "atendimento-prioritario-saude",
    ]);
    for (const l of LETTERS) {
      expect(l.rights.length, l.key).toBeGreaterThan(0);
      for (const r of l.rights) expect(getRight(r), `${l.key} → ${r}`).toBeDefined();
      expect(l.tips.length).toBeGreaterThan(0);
    }
    expect(lettersForRight("plano-de-saude").map((l) => l.key)).toEqual([
      "requerimento-plano-terapias",
      "negativa-plano-por-escrito",
    ]);
  });

  it("preenche com os dados da família e deixa a cidade em branco", () => {
    for (const l of LETTERS) {
      const text = l.build(full);
      expect(text, l.key).toContain("__________ (cidade), 7 de outubro de 2026.");
      expect(text, l.key).toContain("Ana Souza");
      expect(text, l.key).not.toMatch(/undefined|null|NaN|\[object/);
    }
    const school = getLetter("escola-pei-apoio")!.build(full);
    expect(school).toContain("Pedro Henrique Souza");
    expect(school).toContain("10/03/2020");
    expect(school).toContain("EM Monteiro Lobato");
    expect(school).toContain("1º ano");
    expect(school).toContain("Lei nº 12.764/2012");

    const plan = getLetter("requerimento-plano-terapias")!.build(full);
    expect(plan).toContain("Plano Exemplo 123456");
    expect(plan).toContain("por escrito, dentro do prazo regulamentar");

    const denial = getLetter("negativa-plano-por-escrito")!.build(full);
    expect(denial).toContain("motivo detalhado");

    const intro = getLetter("carta-apresentacao-escola")!.build(full);
    for (const piece of ["Dinossauros e trens", "Barulho de secador", "Abafador de ruído", "Frases curtas e figuras", "Fala poucas palavras."]) {
      expect(intro).toContain(piece);
    }

    const priority = getLetter("atendimento-prioritario-saude")!.build(full);
    expect(priority).toContain("Lei nº 10.048/2000");
    expect(priority).toContain("Abafador de ruído");
    expect(priority).toContain("Barulho de secador; Busca pressão forte");
  });

  it("criança em avaliação: não afirma diagnóstico", () => {
    const evaluating = { ...full, diagnosisStatus: "EM_AVALIACAO" };
    for (const l of LETTERS) {
      const text = l.build(evaluating);
      expect(text, l.key).not.toContain("tem diagnóstico de transtorno do espectro autista");
      expect(text, l.key).not.toContain("é autista.");
    }
    expect(getLetter("atendimento-prioritario-saude")!.build(evaluating)).not.toContain("Lei nº 10.048/2000");
  });

  it("sem criança cadastrada: tudo vira lacuna para completar", () => {
    const empty = emptyLetterData("Maria", new Date("2026-10-07T15:00:00Z"));
    expect(empty.todayLong).toBe("7 de outubro de 2026");
    for (const l of LETTERS) {
      const text = l.build(empty);
      expect(text, l.key).toContain(BLANK);
      expect(text, l.key).toContain("Maria");
      expect(text, l.key).not.toMatch(/undefined|null|NaN/);
    }
    // nome de quem assina em branco também vira lacuna
    expect(getLetter("escola-pei-apoio")!.build(emptyLetterData(""))).toContain(`Eu, ${BLANK}, responsável`);
    // sem nome, a frase não fica "cuidar de a criança" nem começa com minúscula
    const intro = getLetter("carta-apresentacao-escola")!.build(empty);
    expect(intro).not.toContain("de a criança");
    expect(intro).toContain(`${BLANK} é autista.`);
    for (const l of LETTERS) expect(l.build(empty), l.key).not.toMatch(/\n\na criança/);
  });

  it("data por extenso no fuso de Brasília", () => {
    expect(formatLongDate(new Date("2026-10-07T12:00:00Z"))).toBe("7 de outubro de 2026");
    // 01:30 UTC do dia 1º ainda é dia 31 em Brasília
    expect(formatLongDate(new Date("2026-11-01T01:30:00Z"))).toBe("31 de outubro de 2026");
    expect(formatLongDate(new Date("2026-11-01T12:00:00Z"))).toBe("1º de novembro de 2026");
  });
});

describe("artigos", () => {
  it("tem os 10 artigos pedidos, com slugs únicos", () => {
    expect(ARTICLES).toHaveLength(10);
    const slugs = ARTICLES.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(10);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9-]+$/);
  });

  it("cada artigo tem de 600 a 900 palavras", () => {
    for (const a of ARTICLES) {
      const words = articleWordCount(a);
      expect(words, `${a.slug}: ${words} palavras`).toBeGreaterThanOrEqual(600);
      expect(words, `${a.slug}: ${words} palavras`).toBeLessThanOrEqual(900);
      expect(readingMinutes(a)).toBeGreaterThanOrEqual(3);
    }
  });

  it("estrutura: começa com parágrafo, tem seções, ajuda e fontes oficiais", () => {
    for (const a of ARTICLES) {
      expect(a.blocks[0].type, a.slug).toBe("p");
      expect(a.blocks.filter((b) => b.type === "h2").length, a.slug).toBeGreaterThanOrEqual(3);
      expect(a.seekHelp.length, a.slug).toBeGreaterThanOrEqual(3);
      expectOfficialSources(a.sources, a.slug);
      for (const b of a.blocks) {
        if (b.type === "cta") expectInternalRoute(b.href);
        const text = blocksText([b]);
        expect(text, a.slug).not.toMatch(/<[a-z/][^>]*>/i); // sem HTML cru
      }
    }
  });

  it("liga rotina com /rotinas e cuidar de quem cuida com /cuidar", () => {
    const ctas = (slug: string) => getArticle(slug)!.blocks.filter((b) => b.type === "cta").map((b) => (b as { href: string }).href);
    expect(ctas("rotina-e-transicoes")).toContain("/rotinas");
    expect(ctas("cuidar-de-quem-cuida")).toContain("/cuidar");
  });

  it("sono: melatonina só com orientação médica", () => {
    const text = blocksText(getArticle("sono-habitos-que-ajudam")!.blocks);
    expect(text).toContain("Melatonina e qualquer remédio para o sono só devem ser usados com orientação médica");
  });

  it("não promete cura nem indica dose", () => {
    for (const a of ARTICLES) {
      const text = `${blocksText(a.blocks)} ${a.seekHelp.join(" ")}`;
      for (const re of FORBIDDEN) expect(text, `${a.slug}: ${re}`).not.toMatch(re);
    }
  });

  it("busca por título sem acento e com várias palavras", () => {
    expect(searchArticles("").length).toBe(10);
    expect(searchArticles(null).length).toBe(10);
    expect(searchArticles("SONO").map((a) => a.slug)).toEqual(["sono-habitos-que-ajudam"]);
    expect(searchArticles("comunicacao").map((a) => a.slug)).toEqual(["comunicacao-fala-gestos-caa"]);
    expect(searchArticles("escola inclusão").map((a) => a.slug)).toEqual(["escola-e-inclusao"]);
    expect(searchArticles("xyz")).toEqual([]);
  });

  it("sugere outros artigos sem repetir o atual", () => {
    const last = ARTICLES[ARTICLES.length - 1].slug;
    const others = otherArticles(last, 3);
    expect(others).toHaveLength(3);
    expect(others.map((a) => a.slug)).not.toContain(last);
    expect(others[0].slug).toBe(ARTICLES[0].slug);
    expect(otherArticles("nao-existe", 2)).toHaveLength(2);
  });
});

describe("sinais de alerta", () => {
  it("5 faixas na ordem, sem buracos nas idades", () => {
    expect(SIGN_BANDS.map((b) => b.key)).toEqual(["6-12m", "12-18m", "18-24m", "2-3a", "3-5a"]);
    for (let i = 1; i < SIGN_BANDS.length; i++) {
      expect(SIGN_BANDS[i].fromMonths).toBe(SIGN_BANDS[i - 1].toMonths);
    }
    for (const b of SIGN_BANDS) expect(b.signs.length).toBeGreaterThanOrEqual(6);
  });

  it("ids únicos (inclui o item destacado)", () => {
    const ids = [REGRESSION_SIGN.id, ...SIGN_BANDS.flatMap((b) => b.signs.map((s) => s.id))];
    expect(new Set(ids).size).toBe(ids.length);
    expect(allSignIds().size).toBe(ids.length);
  });

  it("traz os sinais clássicos citados por CDC e SBP", () => {
    const all = SIGN_BANDS.flatMap((b) => b.signs.map((s) => s.text)).join(" | ");
    expect(all).toContain("contato visual");
    expect(all).toMatch(/chamam pelo nome/);
    expect(all).toContain("Não aponta para mostrar");
    expect(all).toContain("16 a 18 meses");
    expect(all).toContain("até os 24 meses");
    expect(all).toContain("interesses muito restritos");
    expect(all).toContain("movimentos repetitivos");
    expect(all).toMatch(/sons, texturas/);
  });

  it("orientação fixa, sem pontuação nem risco", () => {
    expect(SIGNS_GUIDANCE).toBe(
      "Marcar sinais não confirma nem descarta autismo. Leve esta lista ao pediatra e peça avaliação do desenvolvimento; a triagem M-CHAT-R/F é aplicada por profissionais entre 18 e 24 meses."
    );
    expect(REGRESSION_ADVICE).toBe("Perda de fala ou de habilidades em qualquer idade → procure o pediatra logo.");
    const all = [SIGNS_GUIDANCE, ...SIGN_BANDS.flatMap((b) => b.signs.map((s) => s.text))].join(" ");
    expect(all).not.toMatch(/risco|pontos|pontuação|resultado/i);
    expectOfficialSources(SIGN_SOURCES, "sinais");
  });

  it("faixa pela idade em meses", () => {
    expect(bandForAge(null)).toBeNull();
    expect(bandForAge(undefined)).toBeNull();
    expect(bandForAge(-1)).toBeNull();
    expect(bandForAge(2)).toBe("6-12m");
    expect(bandForAge(11)).toBe("6-12m");
    expect(bandForAge(12)).toBe("12-18m");
    expect(bandForAge(17)).toBe("12-18m");
    expect(bandForAge(18)).toBe("18-24m");
    expect(bandForAge(24)).toBe("2-3a");
    expect(bandForAge(35)).toBe("2-3a");
    expect(bandForAge(36)).toBe("3-5a");
    expect(bandForAge(100)).toBe("3-5a");
    expect(isSignBandKey("2-3a")).toBe(true);
    expect(isSignBandKey("9-10a")).toBe(false);
  });

  it("observação para idades fora das faixas", () => {
    expect(ageBandNote(3)).toContain("6 meses");
    expect(ageBandNote(30)).toBeNull();
    expect(ageBandNote(80)).toContain("crianças maiores");
    expect(ageBandNote(null)).toBeNull();
  });

  it("agrupa os marcados por faixa, na ordem, ignorando ids desconhecidos", () => {
    const groups = groupMarkedSigns(["3-5-amigos", "12-18-apontar", "inventado", "12-18-palavras"]);
    expect(groups.map((g) => g.band.key)).toEqual(["12-18m", "3-5a"]);
    expect(groups[0].signs.map((s) => s.id)).toEqual(["12-18-apontar", "12-18-palavras"]);
    expect(groupMarkedSigns([])).toEqual([]);
  });

  it("próximos passos: SUS, plano e consulta, sem prometer nada", () => {
    const sus = EVALUATION_STEPS.sus.join(" ");
    expect(sus).toContain("UBS");
    expect(sus).toMatch(/neuropediatra ou psiquiatra infantil/);
    expect(sus).toContain("CER");
    expect(sus).toContain("CAPSi");
    expect(EVALUATION_STEPS.plan.join(" ")).toContain("pediatra");
    const consult = EVALUATION_STEPS.consult.join(" ");
    expect(consult).toContain("vídeos");
    expect(consult).toContain("diário");
    expect(consult).toContain("antes do laudo");
    expect(EVALUATION_LAW_NOTE).toContain("13.438/2017");
    const all = [sus, consult, EVALUATION_STEPS.plan.join(" ")].join(" ");
    for (const re of FORBIDDEN) expect(all).not.toMatch(re);
  });
});
