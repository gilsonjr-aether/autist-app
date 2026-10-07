/*
 * Emojis curados para rotinas visuais. Cada um tem um rótulo em português
 * (usado como nome acessível no seletor e na busca). Este arquivo é puro e
 * pode ser importado em componentes de cliente.
 *
 * Preferimos emojis antigos (Unicode ≤ 13), que aparecem bem em celulares
 * mais simples.
 */

export type RoutineEmoji = { emoji: string; label: string };
export type EmojiCategory = { key: string; label: string; icon: string; items: readonly RoutineEmoji[] };

export const EMOJI_CATEGORIES: readonly EmojiCategory[] = [
  {
    key: "higiene",
    label: "Higiene",
    icon: "🧼",
    items: [
      { emoji: "🛁", label: "banho na banheira" },
      { emoji: "🚿", label: "chuveiro" },
      { emoji: "🪥", label: "escova de dentes" },
      { emoji: "🧼", label: "sabonete" },
      { emoji: "🧴", label: "shampoo, creme ou pasta" },
      { emoji: "🚽", label: "vaso sanitário" },
      { emoji: "🧻", label: "papel higiênico" },
      { emoji: "👐", label: "lavar as mãos" },
      { emoji: "💧", label: "água" },
      { emoji: "🧖", label: "toalha, secar" },
      { emoji: "💇", label: "cabelo, pentear" },
      { emoji: "🧽", label: "esponja, lavar" },
      { emoji: "💅", label: "unhas" },
    ],
  },
  {
    key: "comida",
    label: "Comida",
    icon: "🍽️",
    items: [
      { emoji: "🍽️", label: "refeição, prato" },
      { emoji: "🥣", label: "café da manhã, mingau" },
      { emoji: "🥛", label: "leite" },
      { emoji: "🍞", label: "pão" },
      { emoji: "🍎", label: "fruta, maçã" },
      { emoji: "🍌", label: "banana" },
      { emoji: "🥪", label: "lanche, sanduíche" },
      { emoji: "🍚", label: "arroz" },
      { emoji: "🥕", label: "legumes, cenoura" },
      { emoji: "🍝", label: "macarrão" },
      { emoji: "🍪", label: "biscoito" },
      { emoji: "🧃", label: "suco de caixinha" },
      { emoji: "🚰", label: "beber água, torneira" },
      { emoji: "🎂", label: "bolo de aniversário" },
    ],
  },
  {
    key: "escola",
    label: "Escola",
    icon: "🏫",
    items: [
      { emoji: "🏫", label: "escola" },
      { emoji: "🎒", label: "mochila" },
      { emoji: "📚", label: "livros" },
      { emoji: "✏️", label: "lápis, lição de casa" },
      { emoji: "🖍️", label: "giz de cera, colorir" },
      { emoji: "✂️", label: "tesoura, recortar" },
      { emoji: "📖", label: "ler, história" },
      { emoji: "👩‍🏫", label: "professora" },
      { emoji: "🔤", label: "letras" },
      { emoji: "🧮", label: "contar, números" },
      { emoji: "🍱", label: "lancheira" },
      { emoji: "👫", label: "colegas, amigos" },
    ],
  },
  {
    key: "brincar",
    label: "Brincar",
    icon: "🧸",
    items: [
      { emoji: "🧸", label: "brinquedo" },
      { emoji: "🧩", label: "quebra-cabeça" },
      { emoji: "⚽", label: "bola" },
      { emoji: "🎨", label: "pintar, desenhar" },
      { emoji: "🧱", label: "blocos de montar" },
      { emoji: "📱", label: "tablet, celular" },
      { emoji: "📺", label: "televisão, desenho animado" },
      { emoji: "🎮", label: "videogame" },
      { emoji: "🎵", label: "música" },
      { emoji: "🤸", label: "pular, se mexer" },
      { emoji: "🚲", label: "bicicleta" },
      { emoji: "🎈", label: "balão, festa" },
      { emoji: "🎁", label: "presente" },
      { emoji: "🪁", label: "pipa" },
    ],
  },
  {
    key: "sentimentos",
    label: "Sentimentos",
    icon: "🙂",
    items: [
      { emoji: "😀", label: "feliz" },
      { emoji: "😢", label: "triste" },
      { emoji: "😠", label: "bravo" },
      { emoji: "😨", label: "com medo" },
      { emoji: "😴", label: "com sono" },
      { emoji: "😌", label: "calmo" },
      { emoji: "🤗", label: "abraço" },
      { emoji: "🌬️", label: "respirar fundo" },
      { emoji: "🎧", label: "fone abafador" },
      { emoji: "🔊", label: "barulho" },
      { emoji: "⏳", label: "esperar" },
      { emoji: "✋", label: "parar, pausa" },
      { emoji: "🙋", label: "pedir ajuda" },
      { emoji: "👋", label: "oi, tchau" },
      { emoji: "👆", label: "apertar, apontar" },
      { emoji: "👍", label: "muito bem" },
      { emoji: "⭐", label: "estrela, conquista" },
      { emoji: "❤️", label: "carinho" },
      { emoji: "🎉", label: "comemorar" },
    ],
  },
  {
    key: "lugares",
    label: "Lugares",
    icon: "📍",
    items: [
      { emoji: "🏠", label: "casa" },
      { emoji: "🏡", label: "casa da família, vovó" },
      { emoji: "🏥", label: "hospital, clínica" },
      { emoji: "🏢", label: "prédio, consultório" },
      { emoji: "🛒", label: "mercado, carrinho" },
      { emoji: "🏪", label: "loja" },
      { emoji: "🏞️", label: "parque" },
      { emoji: "🏖️", label: "praia" },
      { emoji: "⛪", label: "igreja" },
      { emoji: "💈", label: "barbearia, salão" },
      { emoji: "🎪", label: "circo, evento" },
      { emoji: "🍔", label: "lanchonete" },
    ],
  },
  {
    key: "transporte",
    label: "Transporte",
    icon: "🚗",
    items: [
      { emoji: "🚗", label: "carro" },
      { emoji: "🚌", label: "ônibus" },
      { emoji: "🚕", label: "táxi, aplicativo" },
      { emoji: "🚇", label: "metrô" },
      { emoji: "🚂", label: "trem" },
      { emoji: "✈️", label: "avião" },
      { emoji: "🚶", label: "caminhar" },
      { emoji: "🛴", label: "patinete" },
      { emoji: "💺", label: "assento, cadeirinha" },
      { emoji: "🛣️", label: "estrada" },
      { emoji: "🚦", label: "semáforo" },
      { emoji: "🛑", label: "parar" },
    ],
  },
  {
    key: "saude",
    label: "Saúde",
    icon: "🩺",
    items: [
      { emoji: "🩺", label: "médico, consulta" },
      { emoji: "👩‍⚕️", label: "profissional de saúde" },
      { emoji: "🦷", label: "dente, dentista" },
      { emoji: "💉", label: "vacina, picadinha" },
      { emoji: "🩹", label: "curativo" },
      { emoji: "🌡️", label: "termômetro" },
      { emoji: "🧪", label: "exame" },
      { emoji: "🪑", label: "cadeira, sala de espera" },
      { emoji: "👄", label: "boca" },
      { emoji: "👅", label: "língua" },
      { emoji: "👂", label: "ouvido" },
      { emoji: "👀", label: "olhos, olhar" },
    ],
  },
  {
    key: "casa",
    label: "Casa e roupa",
    icon: "🛏️",
    items: [
      { emoji: "🛏️", label: "cama, dormir" },
      { emoji: "⏰", label: "despertador, acordar" },
      { emoji: "👕", label: "camiseta, vestir" },
      { emoji: "👖", label: "calça" },
      { emoji: "🩳", label: "short, roupa de baixo" },
      { emoji: "🧥", label: "casaco" },
      { emoji: "🧦", label: "meias" },
      { emoji: "👟", label: "tênis, calçar" },
      { emoji: "🧺", label: "cesto de roupa" },
      { emoji: "🛋️", label: "sofá, descansar" },
      { emoji: "🚪", label: "porta, sair" },
      { emoji: "💡", label: "luz" },
      { emoji: "🧹", label: "arrumar, varrer" },
      { emoji: "📦", label: "caixa, guardar" },
      { emoji: "👪", label: "família" },
    ],
  },
  {
    key: "natureza",
    label: "Natureza",
    icon: "🌳",
    items: [
      { emoji: "🌅", label: "amanhecer" },
      { emoji: "🌞", label: "bom dia, sol" },
      { emoji: "☀️", label: "dia de sol" },
      { emoji: "🌙", label: "noite, lua" },
      { emoji: "🌧️", label: "chuva" },
      { emoji: "🌈", label: "arco-íris" },
      { emoji: "🌳", label: "árvore" },
      { emoji: "🌸", label: "flor" },
      { emoji: "🐶", label: "cachorro" },
      { emoji: "🐱", label: "gato" },
      { emoji: "🐦", label: "passarinho" },
      { emoji: "🦋", label: "borboleta" },
      { emoji: "🐠", label: "peixe" },
      { emoji: "🌊", label: "mar" },
    ],
  },
];

/** Todos os emojis curados, sem repetição, na ordem das categorias. */
export const ALL_ROUTINE_EMOJIS: readonly RoutineEmoji[] = (() => {
  const seen = new Set<string>();
  const out: RoutineEmoji[] = [];
  for (const c of EMOJI_CATEGORIES) {
    for (const e of c.items) {
      if (!seen.has(e.emoji)) {
        seen.add(e.emoji);
        out.push(e);
      }
    }
  }
  return out;
})();

const CURATED = new Set(ALL_ROUTINE_EMOJIS.map((e) => e.emoji));

/** O emoji faz parte da lista curada (aparece no seletor)? */
export function isCuratedEmoji(emoji: string): boolean {
  return CURATED.has(emoji);
}

/** Rótulo em português de um emoji curado (para leitores de tela). */
export function emojiLabel(emoji: string): string | undefined {
  return ALL_ROUTINE_EMOJIS.find((e) => e.emoji === emoji)?.label;
}

/** Emoji padrão do passo e da rotina quando nada foi escolhido. */
export const DEFAULT_STEP_EMOJI = "⭐";
export const DEFAULT_ROUTINE_EMOJI = "🌞";

/** Tamanho máximo (em unidades UTF-16) de um emoji colado do teclado. */
export const EMOJI_MAX_LENGTH = 20;

// Só pictogramas e seus "modificadores" (tom de pele, ZWJ, seletor de variação, keycap, tags).
const EMOJI_CHARS = /^[\p{Extended_Pictographic}\p{Emoji_Component}‍️⃣]+$/u;
const HAS_PICTOGRAPH = /\p{Extended_Pictographic}|\p{Regional_Indicator}{2}/u;

/** Quantos grafemas ("caracteres visíveis") o texto tem — para quando passa de 1. */
function graphemeCount(value: string): number {
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    let count = 0;
    for (const _segment of new Intl.Segmenter("pt-BR", { granularity: "grapheme" }).segment(value)) {
      count += 1;
      if (count > 1) break;
    }
    return count;
  }
  // Sem Segmenter (navegador muito antigo): cada parte de uma sequência ZWJ
  // pode ter só um pictograma (modificadores e seletores não contam).
  const parts = value.split("‍");
  const single = parts.every((part) => [...part.replace(/[️⃣\p{Emoji_Modifier}]/gu, "")].length <= 1);
  return single ? 1 : 2;
}

/**
 * Aceita os emojis curados e também um único emoji colado do teclado do
 * celular. Recusa letras, números soltos, texto e vários emojis juntos.
 */
export function isRoutineEmoji(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (CURATED.has(value)) return true;
  if (value.length === 0 || value.length > EMOJI_MAX_LENGTH) return false;
  if (!EMOJI_CHARS.test(value) || !HAS_PICTOGRAPH.test(value)) return false;
  return graphemeCount(value) === 1;
}

/** Tira acentos, espaços das pontas e maiúsculas (para busca). */
export function foldText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** Busca por rótulo, sem acento e sem diferenciar maiúsculas. */
export function searchEmojis(query: string): RoutineEmoji[] {
  const q = foldText(query);
  if (!q) return [];
  return ALL_ROUTINE_EMOJIS.filter((e) => foldText(e.label).includes(q));
}
