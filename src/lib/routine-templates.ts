/*
 * Modelos prontos de rotinas visuais. Um toque em "Usar este modelo" copia
 * o modelo para a criança ativa, e a família ajusta do jeito dela.
 *
 * Escrita: frases curtas, concretas e positivas; histórias sociais em
 * primeira pessoa, descrevendo o que vai acontecer (sem prometer resultado
 * e sem palavras com gênero, para servir a qualquer criança).
 */

import type { RoutineKind, RoutinePeriod, StepInput } from "./routines";

export type RoutineTemplate = {
  key: string;
  title: string;
  kind: RoutineKind;
  period: RoutinePeriod;
  emoji: string;
  /** Uma linha explicando para que serve (mostrada na galeria). */
  description: string;
  steps: readonly StepInput[];
};

const s = (emoji: string, text: string, minutes: number | null = null): StepInput => ({ emoji, text, minutes });

export const ROUTINE_TEMPLATES: readonly RoutineTemplate[] = [
  // ───────── Rotinas do dia ─────────
  {
    key: "manha",
    title: "Rotina da manhã",
    kind: "ROTINA",
    period: "MANHA",
    emoji: "🌅",
    description: "Do acordar até estar pronto para sair.",
    steps: [
      s("⏰", "Acordar"),
      s("🚽", "Ir ao banheiro"),
      s("👐", "Lavar as mãos e o rosto"),
      s("👕", "Trocar de roupa"),
      s("🥣", "Tomar café da manhã", 20),
      s("🪥", "Escovar os dentes", 2),
      s("👟", "Calçar os sapatos"),
      s("🎒", "Pegar a mochila"),
    ],
  },
  {
    key: "banho",
    title: "Hora do banho",
    kind: "ROTINA",
    period: "NOITE",
    emoji: "🛁",
    description: "Cada parte do banho, uma de cada vez.",
    steps: [
      s("🧺", "Tirar a roupa e colocar no cesto"),
      s("🚿", "Entrar no chuveiro"),
      s("🧴", "Lavar o cabelo"),
      s("🧼", "Passar sabonete no corpo"),
      s("💧", "Tirar a espuma com água"),
      s("🧖", "Secar com a toalha"),
      s("👕", "Vestir o pijama"),
    ],
  },
  {
    key: "dormir",
    title: "Hora de dormir",
    kind: "ROTINA",
    period: "NOITE",
    emoji: "🌙",
    description: "Uma sequência calma para desacelerar à noite.",
    steps: [
      s("🧸", "Guardar os brinquedos"),
      s("👕", "Vestir o pijama"),
      s("🪥", "Escovar os dentes", 2),
      s("🚽", "Ir ao banheiro"),
      s("📖", "Ler uma história", 10),
      s("💡", "Apagar a luz"),
      s("🤗", "Abraço de boa noite"),
      s("🛏️", "Deitar e descansar"),
    ],
  },
  {
    key: "ir-escola",
    title: "Ir para a escola",
    kind: "ROTINA",
    period: "MANHA",
    emoji: "🏫",
    description: "Preparar tudo e chegar na escola com calma.",
    steps: [
      s("👕", "Vestir o uniforme"),
      s("🥣", "Tomar café da manhã", 20),
      s("🪥", "Escovar os dentes", 2),
      s("🍱", "Colocar a lancheira na mochila"),
      s("👟", "Calçar os tênis"),
      s("🎒", "Pegar a mochila"),
      s("🚗", "Ir até a escola"),
      s("👋", "Dar tchau e entrar na escola"),
    ],
  },
  {
    key: "voltar-escola",
    title: "Voltar da escola",
    kind: "ROTINA",
    period: "TARDE",
    emoji: "🏠",
    description: "Chegar em casa, descansar e trocar de atividade.",
    steps: [
      s("🏠", "Chegar em casa"),
      s("👟", "Tirar os tênis"),
      s("🎒", "Guardar a mochila no lugar"),
      s("👐", "Lavar as mãos"),
      s("🥪", "Fazer um lanche", 15),
      s("🛋️", "Descansar um pouco", 15),
      s("🧸", "Hora de brincar"),
    ],
  },
  {
    key: "comer",
    title: "Hora de comer",
    kind: "ROTINA",
    period: "QUALQUER",
    emoji: "🍽️",
    description: "Da pausa na brincadeira até levar o prato.",
    steps: [
      s("🧸", "Guardar o brinquedo"),
      s("👐", "Lavar as mãos"),
      s("🪑", "Sentar à mesa"),
      s("🍽️", "Comer a refeição", 20),
      s("🚰", "Beber água"),
      s("🧽", "Levar o prato para a pia"),
    ],
  },
  {
    key: "dentes",
    title: "Escovar os dentes",
    kind: "ROTINA",
    period: "QUALQUER",
    emoji: "🪥",
    description: "A escovação dividida em partes pequenas.",
    steps: [
      s("🪥", "Pegar a escova"),
      s("🧴", "Colocar um pouquinho de pasta"),
      s("👄", "Escovar os dentes da frente", 1),
      s("🦷", "Escovar os dentes de trás", 1),
      s("👅", "Escovar a língua"),
      s("💧", "Cuspir e enxaguar a boca"),
      s("🧖", "Secar a boca na toalha"),
    ],
  },
  {
    key: "banheiro",
    title: "Usar o banheiro",
    kind: "ROTINA",
    period: "QUALQUER",
    emoji: "🚽",
    description: "Ajuda no desfralde e na autonomia no banheiro.",
    steps: [
      s("🚪", "Entrar no banheiro"),
      s("👖", "Abaixar a roupa"),
      s("🚽", "Sentar no vaso"),
      s("🧻", "Limpar com papel"),
      s("👖", "Subir a roupa"),
      s("💧", "Dar a descarga"),
      s("🧼", "Lavar as mãos com sabonete"),
      s("🧖", "Secar as mãos"),
    ],
  },

  // ───────── Histórias sociais ─────────
  {
    key: "dentista",
    title: "Ida ao dentista",
    kind: "HISTORIA",
    period: "QUALQUER",
    emoji: "🦷",
    description: "Conta o que acontece no consultório, passo a passo.",
    steps: [
      s("🦷", "Hoje eu vou ao dentista. O dentista cuida dos dentes."),
      s("👪", "Alguém da minha família vai comigo."),
      s("🪑", "Na sala de espera, eu espero a minha vez."),
      s("💺", "Eu sento numa cadeira grande. Ela deita devagar."),
      s("💡", "Tem uma luz forte em cima. Eu posso fechar os olhos."),
      s("👄", "O dentista pede para eu abrir a boca. Ele olha meus dentes."),
      s("🔊", "Alguns aparelhos fazem barulho e cócegas. Isso é normal."),
      s("✋", "Se eu precisar de uma pausa, eu levanto a mão."),
      s("🏠", "Quando termina, eu volto para casa."),
    ],
  },
  {
    key: "cabelo",
    title: "Corte de cabelo",
    kind: "HISTORIA",
    period: "QUALQUER",
    emoji: "💈",
    description: "Antecipa a cadeira, a capa, a tesoura e a máquina.",
    steps: [
      s("💈", "Hoje eu vou cortar o cabelo."),
      s("🪑", "Eu sento numa cadeira. Às vezes ela sobe um pouquinho."),
      s("🧥", "Colocam uma capa em mim para o cabelo não cair na roupa."),
      s("💧", "Às vezes molham meu cabelo com um pouco de água."),
      s("✂️", "A tesoura faz um barulhinho. Cortar o cabelo não dói."),
      s("🔊", "A máquina faz barulho e treme. Eu posso usar meu fone."),
      s("✋", "Se eu precisar de uma pausa, eu levanto a mão."),
      s("👀", "No final, eu posso me olhar no espelho."),
    ],
  },
  {
    key: "medico",
    title: "Ir ao médico / exame de sangue",
    kind: "HISTORIA",
    period: "QUALQUER",
    emoji: "🩺",
    description: "Consulta, espera e a picadinha do exame.",
    steps: [
      s("🏥", "Hoje eu vou ao médico."),
      s("🪑", "Primeiro eu espero a minha vez na sala de espera."),
      s("🩺", "O médico pode olhar meus ouvidos e escutar meu coração."),
      s("🧪", "Às vezes eu preciso fazer um exame de sangue."),
      s("👩‍⚕️", "A enfermeira limpa meu braço com um algodão gelado."),
      s("💉", "Eu sinto uma picadinha rápida. Posso apertar a mão de alguém."),
      s("🌬️", "Eu respiro fundo e conto até 10."),
      s("🩹", "Depois ela coloca um curativo no meu braço."),
      s("🏠", "Quando termina, eu vou embora."),
    ],
  },
  {
    key: "viagem-carro",
    title: "Viagem de carro",
    kind: "HISTORIA",
    period: "QUALQUER",
    emoji: "🚗",
    description: "Para viagens longas: o que levar, as paradas e a chegada.",
    steps: [
      s("🚗", "Hoje nós vamos viajar de carro."),
      s("🎒", "Eu levo uma mochila com coisas que eu gosto."),
      s("💺", "Eu sento na minha cadeirinha e coloco o cinto."),
      s("🛣️", "A viagem demora. Eu posso olhar a estrada pela janela."),
      s("🎵", "Eu posso ouvir música ou brincar no carro."),
      s("🍪", "Nós paramos para ir ao banheiro e fazer um lanche."),
      s("😴", "Se eu tiver sono, eu posso dormir no carro."),
      s("🏡", "Quando o carro para de vez, nós chegamos."),
    ],
  },
  {
    key: "festa",
    title: "Festa de aniversário",
    kind: "HISTORIA",
    period: "QUALQUER",
    emoji: "🎂",
    description: "Barulho, gente e a hora do parabéns, sem surpresas.",
    steps: [
      s("🎈", "Hoje eu vou a uma festa de aniversário."),
      s("👫", "Na festa tem outras crianças e adultos."),
      s("🔊", "Pode ter música alta e muita gente falando. Posso usar meu fone."),
      s("🧸", "Eu posso brincar ou ficar num cantinho mais calmo."),
      s("🎂", "Na hora do bolo, todos cantam parabéns e batem palmas."),
      s("✋", "Se eu precisar de uma pausa, eu aviso um adulto."),
      s("🍪", "Eu posso comer as coisas que eu gosto."),
      s("👋", "Quando a festa acaba, eu digo tchau e vou para casa."),
    ],
  },
  {
    key: "escola-nova",
    title: "Professora nova / escola nova",
    kind: "HISTORIA",
    period: "QUALQUER",
    emoji: "👩‍🏫",
    description: "Prepara para uma mudança na escola.",
    steps: [
      s("🏫", "Às vezes as coisas mudam na escola."),
      s("👩‍🏫", "Eu vou ter uma professora nova. Ela vai aprender meu nome."),
      s("🚪", "A sala pode ser diferente. Eu vou conhecer cada cantinho."),
      s("👫", "Eu vou conhecer colegas novos."),
      s("😨", "No começo, eu posso sentir medo ou saudade. Tudo bem."),
      s("🙋", "Se eu precisar de ajuda, eu posso pedir para a professora."),
      s("🎒", "Minhas coisas favoritas podem ir comigo na mochila."),
      s("⏳", "A cada dia, eu conheço um pouco mais da escola."),
      s("🏠", "Depois da aula, eu volto para casa, como sempre."),
    ],
  },

  // ───────── Primeiro / Depois ─────────
  {
    key: "licao-tablet",
    title: "Lição, depois tablet",
    kind: "PRIMEIRO_DEPOIS",
    period: "TARDE",
    emoji: "✏️",
    description: "Primeiro a tarefa, depois o que a criança gosta.",
    steps: [s("✏️", "Fazer a lição de casa"), s("📱", "Usar o tablet")],
  },
  {
    key: "banho-desenho",
    title: "Banho, depois desenho",
    kind: "PRIMEIRO_DEPOIS",
    period: "NOITE",
    emoji: "🛁",
    description: "Ajuda na transição para o banho.",
    steps: [s("🚿", "Tomar banho"), s("📺", "Assistir desenho")],
  },
  {
    key: "comer-brincar",
    title: "Comer, depois brincar",
    kind: "PRIMEIRO_DEPOIS",
    period: "QUALQUER",
    emoji: "🍽️",
    description: "Para a hora da refeição ficar mais previsível.",
    steps: [s("🍽️", "Comer a refeição"), s("🧸", "Brincar")],
  },
];

export function findTemplate(key: string): RoutineTemplate | undefined {
  return ROUTINE_TEMPLATES.find((t) => t.key === key);
}

/** Modelos agrupados por tipo, na ordem de ROUTINE_KINDS. */
export function templatesByKind(): { kind: RoutineKind; title: string; items: RoutineTemplate[] }[] {
  const titles: Record<RoutineKind, string> = {
    ROTINA: "Rotinas do dia",
    HISTORIA: "Histórias sociais",
    PRIMEIRO_DEPOIS: "Primeiro / Depois",
  };
  return (["ROTINA", "HISTORIA", "PRIMEIRO_DEPOIS"] as const).map((kind) => ({
    kind,
    title: titles[kind],
    items: ROUTINE_TEMPLATES.filter((t) => t.kind === kind),
  }));
}
