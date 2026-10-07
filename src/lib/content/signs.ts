/*
 * Sinais de alerta no desenvolvimento — lista EDUCATIVA por faixa etária.
 *
 * Baseada em sinais amplamente citados pelo CDC ("Learn the Signs. Act
 * Early.") e pela Sociedade Brasileira de Pediatria. NÃO é teste, não tem
 * pontuação e não calcula risco. Não reproduz perguntas do M-CHAT.
 * Testado em content.test.ts.
 */

import { SRC, type Source } from "./types";

export type SignBandKey = "6-12m" | "12-18m" | "18-24m" | "2-3a" | "3-5a";

export type Sign = { id: string; text: string };

export type SignBand = {
  key: SignBandKey;
  label: string;
  /** Idade em meses: de `fromMonths` (inclusive) até `toMonths` (exclusive). */
  fromMonths: number;
  toMonths: number;
  signs: readonly Sign[];
};

/** Item destacado, válido em qualquer idade. */
export const REGRESSION_SIGN: Sign = {
  id: "perda-habilidades",
  text: "Perdeu palavras, gestos, brincadeiras ou outras habilidades que já tinha",
};

export const REGRESSION_ADVICE = "Perda de fala ou de habilidades em qualquer idade → procure o pediatra logo.";

/** Texto orientador que aparece SEMPRE junto da lista (nunca um "resultado"). */
export const SIGNS_GUIDANCE =
  "Marcar sinais não confirma nem descarta autismo. Leve esta lista ao pediatra e peça avaliação do desenvolvimento; a triagem M-CHAT-R/F é aplicada por profissionais entre 18 e 24 meses.";

export const SIGN_BANDS: readonly SignBand[] = [
  {
    key: "6-12m",
    label: "6 a 12 meses",
    fromMonths: 0,
    toMonths: 12,
    signs: [
      { id: "6-12-sorriso", text: "Sorri pouco para as pessoas ou quase não troca sorrisos" },
      { id: "6-12-olhar", text: "Faz pouco contato visual ou parece evitar olhar nos olhos" },
      { id: "6-12-expressoes", text: "Quase não mostra expressões no rosto (alegria, surpresa), por volta dos 9 meses" },
      { id: "6-12-nome", text: "Não se vira quando chamam pelo nome, por volta dos 9 a 12 meses" },
      { id: "6-12-balbucio", text: "Quase não faz sons de conversa (“bababá”, “dadadá”) até os 12 meses" },
      { id: "6-12-gestos", text: "Não usa gestos como dar tchau ou estender os braços para pedir colo, por volta dos 12 meses" },
      { id: "6-12-jogos", text: "Não se interessa por brincadeiras de troca, como esconde-achou ou bater palminhas, por volta dos 12 meses" },
      { id: "6-12-objetos", text: "Mostra mais interesse por objetos do que por rostos e pessoas" },
      { id: "6-12-sensorial", text: "Fica muito incomodado(a) com sons, toques ou texturas" },
    ],
  },
  {
    key: "12-18m",
    label: "12 a 18 meses",
    fromMonths: 12,
    toMonths: 18,
    signs: [
      { id: "12-18-apontar", text: "Não aponta para mostrar algo que achou interessante, por volta dos 12 a 18 meses" },
      { id: "12-18-seguir", text: "Não olha para onde você aponta" },
      { id: "12-18-nome", text: "Na maioria das vezes, não responde quando chamam pelo nome" },
      { id: "12-18-mostrar", text: "Não traz objetos para mostrar ou dividir o que gosta com você, por volta dos 15 meses" },
      { id: "12-18-palavras", text: "Não fala nenhuma palavra, por volta dos 16 a 18 meses" },
      { id: "12-18-gestos", text: "Usa poucos gestos ou nenhum (dar tchau, apontar, balançar a cabeça para dizer não)" },
      { id: "12-18-imitar", text: "Imita pouco gestos, sons ou ações simples" },
      { id: "12-18-brincar", text: "Brinca com os objetos sempre do mesmo jeito, como enfileirar ou girar rodinhas" },
      { id: "12-18-sensorial", text: "Reage de forma muito intensa a sons, texturas, luzes ou cheiros" },
    ],
  },
  {
    key: "18-24m",
    label: "18 a 24 meses",
    fromMonths: 18,
    toMonths: 24,
    signs: [
      { id: "18-24-palavras", text: "Fala poucas palavras com significado, ou nenhuma" },
      { id: "18-24-frases", text: "Não junta duas palavras em frases próprias (como “quer água”), até os 24 meses" },
      { id: "18-24-ecolalia", text: "Repete palavras ou trechos que ouviu (de desenhos, por exemplo) em vez de usá-los para se comunicar" },
      { id: "18-24-mao", text: "Pega a sua mão e leva até o que quer, sem olhar para você nem apontar" },
      { id: "18-24-imitar", text: "Imita pouco o que os adultos fazem no dia a dia, como varrer, falar ao telefone ou mexer a panela" },
      { id: "18-24-emocoes", text: "Não percebe quando alguém está machucado ou triste, por volta dos 24 meses" },
      { id: "18-24-mudancas", text: "Fica muito angustiado(a) com pequenas mudanças na rotina" },
      { id: "18-24-movimentos", text: "Faz movimentos repetitivos, como balançar as mãos, girar ou balançar o corpo" },
      { id: "18-24-sensorial", text: "Reage de forma muito intensa a sons, texturas, luzes ou cheiros" },
    ],
  },
  {
    key: "2-3a",
    label: "2 a 3 anos",
    fromMonths: 24,
    toMonths: 36,
    signs: [
      { id: "2-3-criancas", text: "Não presta atenção em outras crianças nem tenta brincar junto, por volta dos 3 anos" },
      { id: "2-3-fala", text: "Fala pouco para conversar ou mais repete frases do que cria as próprias" },
      { id: "2-3-olhar-nome", text: "Faz pouco contato visual e responde pouco quando é chamado(a)" },
      { id: "2-3-interesses", text: "Tem interesses muito restritos e intensos (um só tema ou partes de objetos, como rodas)" },
      { id: "2-3-rituais", text: "Precisa seguir rotinas ou rituais e sofre muito quando algo muda" },
      { id: "2-3-enfileirar", text: "Enfileira brinquedos e fica muito incomodado(a) se alguém mexe" },
      { id: "2-3-movimentos", text: "Faz movimentos repetitivos, como balançar as mãos, girar ou balançar o corpo" },
      { id: "2-3-sensorial", text: "Reage de forma muito intensa (ou quase não reage) a sons, cheiros, sabores, texturas ou luz" },
      { id: "2-3-fazdeconta", text: "Não brinca de faz de conta, como dar comidinha para a boneca, por volta dos 30 meses" },
    ],
  },
  {
    key: "3-5a",
    label: "3 a 5 anos",
    fromMonths: 36,
    toMonths: Number.POSITIVE_INFINITY,
    signs: [
      { id: "3-5-fazdeconta", text: "Não brinca de faz de conta nem de “ser” outra pessoa (professora, super-herói), por volta dos 4 anos" },
      { id: "3-5-amigos", text: "Tem muita dificuldade para brincar e conversar com outras crianças" },
      { id: "3-5-assunto", text: "Fala muito de um só assunto e tem dificuldade de ouvir o outro e esperar a vez de falar" },
      { id: "3-5-linguagem", text: "Usa a fala de um jeito diferente: repete frases, tem entonação incomum ou entende tudo “ao pé da letra”" },
      { id: "3-5-sentimentos", text: "Percebe pouco as expressões e os sentimentos das outras pessoas" },
      { id: "3-5-apresentar", text: "Não canta, não dança nem “se apresenta” para você, por volta dos 5 anos" },
      { id: "3-5-mudancas", text: "Fica muito angustiado(a) com mudanças pequenas e precisa que tudo seja do mesmo jeito" },
      { id: "3-5-movimentos", text: "Faz movimentos repetitivos, como balançar as mãos, girar ou balançar o corpo" },
      { id: "3-5-sensorial", text: "Reage de forma muito intensa a sons, roupas, texturas, cheiros ou sabores" },
    ],
  },
];

export const SIGN_SOURCES: readonly Source[] = [SRC.cdcActEarly, SRC.cdcAutism, SRC.sbp, SRC.oms, SRC.lei13438];

/** "Próximos passos para a avaliação" — caminhos pelo SUS e pelo plano. */
export const EVALUATION_STEPS = {
  sus: [
    "Marque consulta na Unidade Básica de Saúde (UBS, o “postinho”) com o pediatra ou o médico de família e conte o que você observa.",
    "Peça uma avaliação do desenvolvimento. Se o médico concordar que é preciso investigar, ele faz o encaminhamento: para neuropediatra ou psiquiatra infantil, para um CER (Centro Especializado em Reabilitação) ou para o CAPSi (Centro de Atenção Psicossocial Infantojuvenil), conforme a organização da sua cidade.",
    "Anote o número da solicitação e pergunte como acompanhar a fila. Se demorar sem notícia, volte à UBS.",
  ],
  plan: [
    "Marque consulta com o pediatra e peça uma avaliação do desenvolvimento.",
    "Com o pedido médico, agende o especialista (neuropediatra ou psiquiatra infantil) e as avaliações indicadas, como a de fonoaudiologia.",
    "Se o plano demorar além dos prazos da ANS ou negar, peça a resposta por escrito e veja o guia do plano de saúde.",
  ],
  consult: [
    "Leve esta lista impressa e a Caderneta da Criança.",
    "Grave vídeos curtos do que preocupa você: a criança brincando, quando é chamada pelo nome, num momento difícil. Vídeos mostram o que nem sempre aparece no consultório.",
    "Use o diário do app nas semanas antes da consulta: humor, sono, alimentação e crises ajudam o médico a entender o dia a dia.",
    "Anote suas perguntas antes, para não esquecer na hora.",
    "Se a audição da criança ainda não foi avaliada, pergunte ao pediatra sobre isso.",
    "Quando a equipe indicar, as terapias (como fonoaudiologia e terapia ocupacional) podem começar antes do laudo final. Não é preciso esperar o diagnóstico fechado para a criança receber apoio.",
  ],
} as const satisfies Record<string, readonly string[]>;

/** Bom saber sobre a avaliação (Lei nº 13.438/2017, que alterou o ECA). */
export const EVALUATION_LAW_NOTE =
  "Desde 2017, a lei determina que, nos primeiros 18 meses de vida, as consultas de acompanhamento com o pediatra usem um protocolo ou instrumento para ajudar a detectar riscos ao desenvolvimento psíquico da criança (Lei nº 13.438/2017). Você pode perguntar ao pediatra sobre isso.";

export function isSignBandKey(v: unknown): v is SignBandKey {
  return typeof v === "string" && SIGN_BANDS.some((b) => b.key === v);
}

export function getSignBand(key: SignBandKey): SignBand {
  return SIGN_BANDS.find((b) => b.key === key) ?? SIGN_BANDS[0];
}

/**
 * Faixa sugerida pela idade em meses. Abaixo de 6 meses usa a primeira
 * faixa; de 5 anos em diante, a última (com aviso na tela).
 */
export function bandForAge(months: number | null | undefined): SignBandKey | null {
  if (months === null || months === undefined || !Number.isFinite(months) || months < 0) return null;
  const band = SIGN_BANDS.find((b) => months >= b.fromMonths && months < b.toMonths);
  return band?.key ?? SIGN_BANDS[SIGN_BANDS.length - 1].key;
}

/** Observação sobre a idade fora das faixas (abaixo de 6 meses ou 6 anos ou mais). */
export function ageBandNote(months: number | null | undefined): string | null {
  if (months === null || months === undefined || !Number.isFinite(months)) return null;
  if (months < 6)
    return "A lista começa nos 6 meses. Antes disso, acompanhe os marcos da Caderneta da Criança e converse com o pediatra sobre qualquer dúvida.";
  if (months >= 72)
    return "Em crianças maiores, os sinais podem aparecer de outras formas — nas amizades, na escola, na conversa. Se algo preocupa você, converse com o pediatra mesmo assim.";
  return null;
}

/** Todos os ids válidos (faixas + item destacado). */
export function allSignIds(): Set<string> {
  return new Set([REGRESSION_SIGN.id, ...SIGN_BANDS.flatMap((b) => b.signs.map((s) => s.id))]);
}

/**
 * Agrupa os sinais marcados por faixa, na ordem da lista (para imprimir).
 * Ignora ids desconhecidos. Não conta nem pontua nada.
 */
export function groupMarkedSigns(marked: Iterable<string>): { band: SignBand; signs: Sign[] }[] {
  const set = new Set(marked);
  return SIGN_BANDS.map((band) => ({ band, signs: band.signs.filter((s) => set.has(s.id)) })).filter((g) => g.signs.length > 0);
}
