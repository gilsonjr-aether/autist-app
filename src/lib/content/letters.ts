/*
 * Modelos de documento preenchidos com os dados da família.
 *
 * Funções puras: recebem os dados JÁ decifrados (a página decifra no
 * servidor) e devolvem texto simples para um <textarea>. Nada aqui vai para
 * URL, log ou banco. Campos sem informação viram "__________" para a
 * família completar à mão.
 *
 * Os textos citam só normas conferidas (ver rights.ts). Testado em
 * content.test.ts.
 */

import { toLocalDateInput } from "@/lib/dates";

export const BLANK = "__________";
const BLANK_DATE = "____/____/______";

/** Dados usados nos modelos (textos da ficha já decifrados). */
export type LetterData = {
  childName: string | null;
  /** Apelido ou primeiro nome, para o texto ficar natural. */
  childShortName: string | null;
  /** "06/10/2020" */
  birthDate: string | null;
  /** "5 anos e 2 meses" */
  age: string | null;
  school: string | null;
  schoolGrade: string | null;
  /** Quem está logado e vai assinar. */
  parentName: string;
  /** "7 de outubro de 2026" */
  todayLong: string;
  /** SUSPEITA | EM_AVALIACAO | DIAGNOSTICADO (ou null sem criança) */
  diagnosisStatus: string | null;
  /** Rótulo de COMMUNICATION ("Fala poucas palavras"). */
  communication: string | null;
  healthPlan: string | null;
  likes: string | null;
  dislikes: string | null;
  sensory: string | null;
  calming: string | null;
  communicationTips: string | null;
  allergies: string | null;
};

export type LetterTemplate = {
  key: string;
  emoji: string;
  title: string;
  /** Para quem vai ("Para a escola"). */
  audience: string;
  description: string;
  /** Direitos relacionados (chaves de rights.ts). */
  rights: readonly string[];
  /** Precisa dos textos cifrados da ficha (a página só decifra quando precisa). */
  usesProfile: boolean;
  /** Precisa do plano de saúde (cifrado). */
  usesHealthPlan: boolean;
  /** Como entregar / cuidados. */
  tips: readonly string[];
  build: (d: LetterData) => string;
};

const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** Data por extenso no fuso de Brasília: "7 de outubro de 2026" ("1º" no dia 1). */
export function formatLongDate(d: Date): string {
  const [y, m, day] = toLocalDateInput(d).split("-").map(Number);
  return `${day === 1 ? "1º" : day} de ${MONTHS[m - 1]} de ${y}`;
}

/** Valor ou lacuna para completar. */
function v(value: string | null | undefined, blank = BLANK): string {
  const t = value?.trim();
  return t ? t : blank;
}

function fullName(d: LetterData): string {
  return v(d.childName);
}

/**
 * Nome curto para as frases. Sem criança cadastrada vira lacuna (e não
 * "a criança"), para não gerar "cuidar de a criança" nem frase com
 * minúscula no começo.
 */
function shortName(d: LetterData): string {
  return v(d.childShortName ?? d.childName);
}

const isDiagnosed = (d: LetterData) => d.diagnosisStatus === "DIAGNOSTICADO" || d.diagnosisStatus === null;

function signature(d: LetterData, extra?: string): string {
  return [
    "Atenciosamente,",
    "",
    "",
    "______________________________",
    v(d.parentName),
    `Responsável por ${fullName(d)}`,
    ...(extra ? [extra] : []),
    `Telefone: ${BLANK}`,
    `E-mail: ${BLANK}`,
  ].join("\n");
}

function header(d: LetterData): string {
  return `${BLANK} (cidade), ${d.todayLong}.`;
}

function paragraphs(...parts: (string | false | null | undefined)[]): string {
  return parts.filter((p): p is string => typeof p === "string" && p.length > 0).join("\n\n");
}

// ───────────────────────── Modelos ─────────────────────────

function schoolPeiSupport(d: LetterData): string {
  const name = fullName(d);
  const short = shortName(d);
  const grade = d.schoolGrade?.trim() ? `matriculado(a) no(a) ${d.schoolGrade.trim()}` : `matriculado(a) na turma ${BLANK}`;
  const diagnosis = isDiagnosed(d)
    ? `${short} tem diagnóstico de transtorno do espectro autista (TEA), conforme laudo anexo.`
    : `${short} está em avaliação para transtorno do espectro autista (TEA). Mesmo antes do laudo final, as adaptações pedagógicas podem começar: o atendimento educacional especializado é pedagógico e não depende de laudo médico.`;
  return paragraphs(
    header(d),
    `À Direção da escola ${v(d.school)}\nCom cópia para a Coordenação Pedagógica`,
    "Assunto: Pedido de Plano Educacional Individualizado (PEI), de atendimento educacional especializado (AEE) e de avaliação da necessidade de profissional de apoio escolar",
    `Eu, ${v(d.parentName)}, responsável legal pelo(a) estudante ${name}, nascido(a) em ${v(d.birthDate, BLANK_DATE)}, ${grade}, venho, respeitosamente, solicitar:`,
    `1. A elaboração, em conjunto com a família e, se possível, com os profissionais que acompanham ${short}, de um Plano Educacional Individualizado (PEI) — ou do plano adotado por esta rede de ensino —, com objetivos, adaptações de atividades e de avaliações, recursos de apoio e forma de acompanhamento;`,
    "2. A oferta do atendimento educacional especializado (AEE), quando indicado;",
    `3. A avaliação da necessidade de profissional de apoio escolar para ${short}, considerando as necessidades de comunicação, interação social, locomoção, alimentação, higiene e cuidados pessoais.`,
    diagnosis,
    "A Lei nº 12.764/2012 garante à pessoa com TEA incluída em classe comum, em casos de comprovada necessidade, o direito a acompanhante especializado. A Lei Brasileira de Inclusão (Lei nº 13.146/2015) assegura sistema educacional inclusivo, adaptações razoáveis e profissional de apoio escolar, e proíbe a cobrança de valores adicionais por essas medidas nas escolas particulares.",
    "Anexos: cópia do laudo ou relatório médico e relatórios das terapias (quando houver).",
    "Coloco-me à disposição para uma reunião. Peço, por gentileza, resposta por escrito e o número de protocolo deste pedido (ou a assinatura de recebimento na minha via).",
    signature(d)
  );
}

function beneficiaryBlock(d: LetterData): string {
  return [
    `Beneficiário(a): ${fullName(d)}`,
    `Data de nascimento: ${v(d.birthDate, BLANK_DATE)}`,
    `Plano e número da carteirinha: ${v(d.healthPlan)}`,
    `Responsável: ${v(d.parentName)}`,
  ].join("\n");
}

function planTherapies(d: LetterData): string {
  const short = shortName(d);
  const diagnosis = isDiagnosed(d)
    ? `${short} tem diagnóstico de transtorno do espectro autista (TEA), conforme relatório médico anexo.`
    : `${short} está em investigação diagnóstica e o(a) médico(a) assistente prescreveu as terapias acima.`;
  const rules = isDiagnosed(d)
    ? "Pelas normas da Agência Nacional de Saúde Suplementar (ANS) em vigor desde 2022, não há limite de número de sessões com fonoaudiólogo, psicólogo, terapeuta ocupacional e fisioterapeuta, e o tratamento de pessoas com transtornos globais do desenvolvimento, como o TEA, deve ter cobertura do método ou da técnica indicados pelo médico assistente."
    : "Pelas normas da Agência Nacional de Saúde Suplementar (ANS) em vigor desde 2022, não há limite de número de sessões com fonoaudiólogo, psicólogo, terapeuta ocupacional e fisioterapeuta.";
  return paragraphs(
    header(d),
    `À operadora de plano de saúde ${BLANK}\nSetor de autorizações / Atendimento ao beneficiário`,
    "Assunto: Pedido de autorização e cobertura das terapias prescritas",
    beneficiaryBlock(d),
    `Venho solicitar a autorização e a cobertura das terapias prescritas para ${short} pelo(a) médico(a) assistente, conforme prescrição anexa:`,
    [
      `- Terapia: ${BLANK} — ____ sessões por semana`,
      `- Terapia: ${BLANK} — ____ sessões por semana`,
      `- Terapia: ${BLANK} — ____ sessões por semana`,
    ].join("\n"),
    diagnosis,
    rules,
    [
      "Solicito que:",
      "1. a resposta seja enviada por escrito, dentro do prazo regulamentar;",
      "2. sejam indicados os profissionais ou clínicas da rede que farão o atendimento, dentro dos prazos máximos definidos pela ANS;",
      "3. em caso de negativa total ou parcial, ela seja informada por escrito, com o motivo detalhado e a cláusula contratual ou a norma que a justifique.",
    ].join("\n"),
    "Peço também o número de protocolo deste pedido.",
    "Anexos: prescrição médica; relatório médico; documento do(a) beneficiário(a).",
    signature(d)
  );
}

function planDenialInWriting(d: LetterData): string {
  const short = shortName(d);
  return paragraphs(
    header(d),
    `À operadora de plano de saúde ${BLANK}\nOuvidoria / Atendimento ao beneficiário`,
    "Assunto: Pedido de informação por escrito sobre negativa de cobertura",
    [
      beneficiaryBlock(d),
      `Protocolo do pedido original: ${BLANK}`,
      `Data do pedido original: ${BLANK_DATE}`,
    ].join("\n"),
    `Em ${BLANK_DATE}, solicitei a autorização de ${BLANK} (terapia, exame ou procedimento) para ${short}, conforme prescrição médica, e:\n(   ) recebi resposta negativa, total ou parcial, sem justificativa por escrito;\n(   ) não recebi resposta dentro do prazo.`,
    [
      "Com base nas normas da ANS sobre o atendimento aos beneficiários, solicito que a operadora informe por escrito, em linguagem clara:",
      "1. o motivo detalhado da negativa;",
      "2. a cláusula contratual ou o dispositivo legal que a justifique;",
      "3. o número de protocolo desta solicitação.",
    ].join("\n"),
    `Peço que a resposta seja enviada para o e-mail ${BLANK} ou para o endereço ${BLANK}.`,
    "Informo que guardarei esta solicitação e a resposta para acompanhamento junto à Agência Nacional de Saúde Suplementar (ANS), se necessário.",
    signature(d)
  );
}

function profileSection(title: string, ...values: (string | null | undefined)[]): string {
  const filled = values.map((x) => x?.trim()).filter((x): x is string => Boolean(x));
  return `${title}\n${filled.length ? filled.join("\n") : `${BLANK}\n${BLANK}`}`;
}

function introductionLetter(d: LetterData): string {
  const short = shortName(d);
  const school = d.school?.trim() ? ` da escola ${d.school.trim()}` : "";
  const about = [
    `Meu nome é ${v(d.parentName)} e sou responsável por ${fullName(d)}`,
    d.age ? `, que tem ${d.age}` : "",
    d.schoolGrade?.trim() ? ` e está no(a) ${d.schoolGrade.trim()}` : "",
    `. Escrevo para apresentar ${short} e contar o que ajuda no dia a dia. Assim, vocês podem conhecer ${short} um pouco antes, e a convivência fica mais tranquila para todos.`,
  ].join("");
  const diagnosis = isDiagnosed(d)
    ? `${short} é autista. Cada criança autista é única, por isso conto abaixo o jeito de ${short}.`
    : `${short} está passando por uma avaliação do desenvolvimento. Enquanto isso, conto abaixo o que já sabemos que ajuda.`;
  return paragraphs(
    header(d),
    `Querida professora, querida equipe${school},`,
    about,
    diagnosis,
    profileSection(`Como ${short} se comunica:`, d.communication ? `${d.communication}.` : null, d.communicationTips),
    profileSection(`Do que ${short} gosta:`, d.likes),
    profileSection("O que ajuda a acalmar:", d.calming),
    profileSection("O que incomoda e o que é melhor evitar:", d.dislikes),
    profileSection("Sons, luzes, toque e outros sentidos:", d.sensory),
    profileSection("Alergias:", d.allergies),
    `Como vamos nos falar:\nGostaria de combinar uma forma de trocarmos notícias (agenda, bilhete ou mensagem). Se acontecer algo diferente — uma crise, um machucado, uma mudança na rotina da turma —, por favor, me avise. Avisos de passeios, festas e mudanças com antecedência ajudam muito ${short} a se preparar.`,
    `Estou à disposição para conversar. Agradeço muito por cuidar de ${short}!`,
    ["Com carinho,", "", v(d.parentName), `Telefone: ${BLANK}`].join("\n")
  );
}

function priorityCare(d: LetterData): string {
  const short = shortName(d);
  const diagnosed = isDiagnosed(d);
  const who = diagnosed
    ? "que tem diagnóstico de transtorno do espectro autista (TEA)"
    : "que está em avaliação para transtorno do espectro autista (TEA)";
  const first = diagnosed
    ? "1. atendimento prioritário, garantido à pessoa com deficiência pela Lei nº 10.048/2000 e pela Lei Brasileira de Inclusão (Lei nº 13.146/2015) — a pessoa com TEA é considerada pessoa com deficiência para todos os efeitos legais (Lei nº 12.764/2012);"
    : "1. atendimento com o menor tempo de espera possível;";
  const bothers = [d.dislikes, d.sensory].map((x) => x?.trim()).filter(Boolean).join("; ");
  return paragraphs(
    header(d),
    `Ao(À) ${BLANK} (nome da clínica, hospital ou laboratório)\nA/C: Recepção e equipe de atendimento`,
    "Assunto: Pedido de atendimento prioritário e de adaptações nas consultas e exames",
    `Eu, ${v(d.parentName)}, responsável por ${fullName(d)}, nascido(a) em ${v(d.birthDate, BLANK_DATE)}, ${who}, solicito, para as consultas e exames de ${short}:`,
    [
      first,
      "2. espera em local mais calmo, com menos barulho e menos pessoas, sempre que possível;",
      "3. agendamento no primeiro horário do dia ou em horário de menor movimento;",
      `4. aviso antes de cada procedimento, com explicações curtas e simples, e a minha presença junto de ${short} sempre que possível;`,
      `5. outras adaptações: ${BLANK}.`,
    ].join("\n"),
    `O que costuma ajudar ${short}: ${v(d.calming)}\nO que costuma incomodar: ${bothers || BLANK}`,
    "Agradeço a compreensão e a parceria. Pequenas adaptações fazem muita diferença para que o atendimento aconteça com tranquilidade.",
    signature(d)
  );
}

export const LETTERS: readonly LetterTemplate[] = [
  {
    key: "escola-pei-apoio",
    emoji: "🏫",
    title: "Pedido à escola: PEI e profissional de apoio",
    audience: "Para a escola",
    description: "Pede o plano educacional individualizado, o AEE e a avaliação da necessidade de profissional de apoio.",
    rights: ["pei-e-aee", "profissional-de-apoio", "matricula-escolar"],
    usesProfile: false,
    usesHealthPlan: false,
    tips: [
      "Imprima duas vias: entregue uma na secretaria e peça para carimbar ou assinar o recebimento na sua via, com a data.",
      "Se enviar por e-mail, guarde o e-mail enviado e a resposta.",
      "Anexe cópias (nunca os originais) do laudo e dos relatórios.",
    ],
    build: schoolPeiSupport,
  },
  {
    key: "requerimento-plano-terapias",
    emoji: "🏥",
    title: "Pedido ao plano: cobertura das terapias",
    audience: "Para o plano de saúde",
    description: "Pede autorização das terapias prescritas, sem limite de sessões, com resposta por escrito no prazo regulamentar.",
    rights: ["plano-de-saude"],
    usesProfile: false,
    usesHealthPlan: true,
    tips: [
      "Envie pelos canais oficiais do plano (aplicativo, e-mail, site ou atendimento presencial) e anote o protocolo.",
      "Junte a prescrição médica detalhada: terapias, sessões por semana e duração.",
      "Se não houver resposta no prazo, registre reclamação na ANS (0800 701 9656).",
    ],
    build: planTherapies,
  },
  {
    key: "negativa-plano-por-escrito",
    emoji: "✉️",
    title: "Pedido ao plano: negativa por escrito",
    audience: "Para o plano de saúde",
    description: "Pede que o plano explique por escrito o motivo da negativa e a cláusula ou norma usada.",
    rights: ["plano-de-saude"],
    usesProfile: false,
    usesHealthPlan: true,
    tips: [
      "Use quando o plano negar por telefone ou não responder no prazo.",
      "Anote o protocolo do atendimento e guarde a resposta.",
      "Com a negativa em mãos, registre reclamação na ANS e, se precisar, procure a Defensoria Pública.",
    ],
    build: planDenialInWriting,
  },
  {
    key: "carta-apresentacao-escola",
    emoji: "💌",
    title: "Carta de apresentação para a escola",
    audience: "Para a professora e a escola",
    description: "Apresenta a criança: como se comunica, do que gosta, o que ajuda e o que evitar. Usa a ficha da criança.",
    rights: ["pei-e-aee", "matricula-escolar"],
    usesProfile: true,
    usesHealthPlan: false,
    tips: [
      "Revise o texto e tire o que você não quiser compartilhar.",
      "Entregue antes do início das aulas ou numa reunião com a professora.",
      "Atualize sempre que algo mudar. Quanto mais completa a ficha da criança, mais completa fica a carta.",
    ],
    build: introductionLetter,
  },
  {
    key: "atendimento-prioritario-saude",
    emoji: "⏩",
    title: "Pedido de prioridade e adaptações em consultas",
    audience: "Para clínicas, hospitais e laboratórios",
    description: "Pede atendimento prioritário, espera em lugar calmo e outras adaptações em consultas e exames.",
    rights: ["atendimento-prioritario", "terapias-sus"],
    usesProfile: true,
    usesHealthPlan: false,
    tips: [
      "Leve impressa na primeira consulta e peça para anexar ao cadastro da criança.",
      "Também pode ser entregue ao agendar exames.",
      "Junte a CIPTEA ou uma cópia do laudo.",
    ],
    build: priorityCare,
  },
];

const BY_KEY = new Map(LETTERS.map((l) => [l.key, l]));

export function getLetter(key: string): LetterTemplate | undefined {
  return BY_KEY.get(key);
}

/** Modelos ligados a um direito (para a página do direito). */
export function lettersForRight(rightKey: string): LetterTemplate[] {
  return LETTERS.filter((l) => l.rights.includes(rightKey));
}

/** Dados vazios (sem criança cadastrada): tudo vira lacuna para completar. */
export function emptyLetterData(parentName: string, now: Date = new Date()): LetterData {
  return {
    childName: null,
    childShortName: null,
    birthDate: null,
    age: null,
    school: null,
    schoolGrade: null,
    parentName,
    todayLong: formatLongDate(now),
    diagnosisStatus: null,
    communication: null,
    healthPlan: null,
    likes: null,
    dislikes: null,
    sensory: null,
    calming: null,
    communicationTips: null,
    allergies: null,
  };
}
