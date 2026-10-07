/*
 * Tipos e textos comuns do conteúdo (Direitos, Aprender, Sinais).
 * Conteúdo é dado puro (sem HTML): as telas montam os elementos.
 * Testado em content.test.ts.
 */

/** Link oficial usado como fonte de um conteúdo. */
export type Source = { label: string; url: string };

/** Link para outra área do app (sempre caminho interno, começando com "/"). */
export type AppLink = { href: string; label: string };

/**
 * Bloco de texto de artigo. Sem HTML cru: a tela converte cada bloco em
 * elemento React (nada de dangerouslySetInnerHTML).
 */
export type Block =
  | { type: "h2"; text: string }
  | { type: "p"; text: string }
  | { type: "ul"; items: readonly string[] }
  | { type: "tip"; title?: string; text: string }
  | { type: "cta"; href: string; label: string };

/** Aviso de revisão do conteúdo jurídico e de sinais. */
export const REVIEW_NOTE = "Conteúdo revisado em outubro de 2026 — confirme nos canais oficiais.";

/** Aviso dos artigos educativos. */
export const EDUCATIONAL_NOTE = "Conteúdo educativo — revisão profissional pendente";

/**
 * Domínios aceitos como fonte oficial. Usado nos testes para garantir que
 * nenhum conteúdo cite site não oficial.
 */
export const OFFICIAL_SOURCE_HOSTS = [
  "www.planalto.gov.br",
  "www.gov.br",
  "meu.inss.gov.br",
  "www.sbp.com.br",
  "www.cdc.gov",
  "www.who.int",
  "www.dpu.def.br",
] as const;

/** Tira acentos e deixa minúsculo — para busca simples ("saude" acha "Saúde"). */
export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Conta palavras de um texto (sequências de letras/números). */
export function countWords(text: string): number {
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/** Texto corrido de uma lista de blocos (para contar palavras e estimar leitura). */
export function blocksText(blocks: readonly Block[]): string {
  return blocks
    .map((b) => {
      switch (b.type) {
        case "ul":
          return b.items.join(" ");
        case "tip":
          return `${b.title ?? ""} ${b.text}`;
        case "cta":
          return b.label;
        default:
          return b.text;
      }
    })
    .join(" ");
}

/** Fontes oficiais usadas em vários lugares. */
export const SRC = {
  lei12764: { label: "Lei nº 12.764/2012 — Lei Berenice Piana (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12764.htm" },
  lei13977: { label: "Lei nº 13.977/2020 — Lei Romeo Mion / CIPTEA (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2020/lei/l13977.htm" },
  lei13146: { label: "Lei nº 13.146/2015 — Lei Brasileira de Inclusão (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13146.htm" },
  lei8742: { label: "Lei nº 8.742/1993 — Lei Orgânica da Assistência Social (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/leis/l8742.htm" },
  lei9656: { label: "Lei nº 9.656/1998 — Lei dos Planos de Saúde (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/leis/l9656.htm" },
  lei8080: { label: "Lei nº 8.080/1990 — Lei Orgânica da Saúde / SUS (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/leis/l8080.htm" },
  lei7853: { label: "Lei nº 7.853/1989 — Apoio às pessoas com deficiência (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/leis/l7853.htm" },
  lei9394: { label: "Lei nº 9.394/1996 — Lei de Diretrizes e Bases da Educação (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/leis/l9394.htm" },
  dec7611: { label: "Decreto nº 7.611/2011 — Atendimento educacional especializado (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2011/decreto/d7611.htm" },
  dec8368: { label: "Decreto nº 8.368/2014 — Regulamenta a Lei Berenice Piana (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/decreto/d8368.htm" },
  lei10048: { label: "Lei nº 10.048/2000 — Atendimento prioritário (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/leis/l10048.htm" },
  lei14624: { label: "Lei nº 14.624/2023 — Cordão de girassol (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2023/lei/l14624.htm" },
  lei8989: { label: "Lei nº 8.989/1995 — Isenção de IPI na compra de veículos (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/leis/l8989.htm" },
  lei8383: { label: "Lei nº 8.383/1991 — inclui a isenção de IOF para pessoa com deficiência física (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/leis/l8383.htm" },
  lei8899: { label: "Lei nº 8.899/1994 — Passe Livre interestadual (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/leis/l8899.htm" },
  lei12933: { label: "Lei nº 12.933/2013 — Meia-entrada (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/lei/l12933.htm" },
  dec8537: { label: "Decreto nº 8.537/2015 — Regulamenta a meia-entrada (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/decreto/d8537.htm" },
  lei8112: { label: "Lei nº 8.112/1990 — Regime dos servidores públicos federais (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/leis/l8112cons.htm" },
  lei13370: { label: "Lei nº 13.370/2016 — Horário especial sem compensação (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2016/lei/l13370.htm" },
  lei10216: { label: "Lei nº 10.216/2001 — Direitos em saúde mental (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/leis/leis_2001/l10216.htm" },
  lei13438: { label: "Lei nº 13.438/2017 — Avaliação do desenvolvimento nos primeiros 18 meses (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2017/lei/l13438.htm" },
  constituicao: { label: "Constituição Federal (Planalto)", url: "https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm" },
  inss: { label: "INSS — Instituto Nacional do Seguro Social (gov.br/inss)", url: "https://www.gov.br/inss/pt-br" },
  meuInss: { label: "Meu INSS — pedidos e acompanhamento", url: "https://meu.inss.gov.br/" },
  mds: { label: "Ministério do Desenvolvimento e Assistência Social — Cadastro Único e CRAS (gov.br/mds)", url: "https://www.gov.br/mds/pt-br" },
  ans: { label: "ANS — Agência Nacional de Saúde Suplementar (gov.br/ans)", url: "https://www.gov.br/ans/pt-br" },
  saude: { label: "Ministério da Saúde (gov.br/saude)", url: "https://www.gov.br/saude/pt-br" },
  mec: { label: "Ministério da Educação (gov.br/mec)", url: "https://www.gov.br/mec/pt-br" },
  receita: { label: "Receita Federal — isenção de IPI para pessoa com deficiência (gov.br/receitafederal)", url: "https://www.gov.br/receitafederal/pt-br" },
  transportes: { label: "Ministério dos Transportes — Passe Livre (gov.br/transportes)", url: "https://www.gov.br/transportes/pt-br" },
  dpu: { label: "Defensoria Pública da União (dpu.def.br)", url: "https://www.dpu.def.br/" },
  sbp: { label: "Sociedade Brasileira de Pediatria — manuais e orientações (sbp.com.br)", url: "https://www.sbp.com.br/" },
  oms: { label: "Organização Mundial da Saúde — Autismo (who.int)", url: "https://www.who.int/news-room/fact-sheets/detail/autism-spectrum-disorders" },
  cdcActEarly: { label: "CDC — Learn the Signs. Act Early. (cdc.gov)", url: "https://www.cdc.gov/ncbddd/actearly/index.html" },
  cdcAutism: { label: "CDC — Autism Spectrum Disorder (cdc.gov)", url: "https://www.cdc.gov/autism/index.html" },
} as const satisfies Record<string, Source>;
