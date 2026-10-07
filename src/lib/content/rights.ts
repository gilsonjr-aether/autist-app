/*
 * Guia de direitos da pessoa autista no Brasil.
 *
 * PRECISÃO: conteúdo jurídico para mães leigas. Só o que é bem
 * estabelecido; quando a regra varia (estado, município, valores, prazos),
 * o texto diz que varia e aponta o canal oficial. Números de lei e de
 * artigo só quando conferidos; na dúvida, cita-se só a lei.
 *
 * `key` é gravado em RightProgress.rightKey — NÃO renomeie chaves existentes.
 * Testado em content.test.ts.
 */

import { RIGHT_STATUS } from "@/lib/constants";
import { SRC, type AppLink, type Source } from "./types";

export type RightCategory = "BASE" | "SAUDE" | "ESCOLA" | "RENDA" | "DIA_A_DIA" | "CARRO";

export const RIGHT_CATEGORIES: readonly { value: RightCategory; label: string }[] = [
  { value: "BASE", label: "Para começar" },
  { value: "SAUDE", label: "Saúde e apoio" },
  { value: "ESCOLA", label: "Escola" },
  { value: "RENDA", label: "Renda e trabalho" },
  { value: "DIA_A_DIA", label: "Dia a dia" },
  { value: "CARRO", label: "Carro" },
];

export type RightGuide = {
  key: string;
  emoji: string;
  title: string;
  /** Uma ou duas frases para a lista. */
  summary: string;
  category: RightCategory;
  whoCanGet: string;
  steps: readonly string[];
  documents: readonly string[];
  whereToGo: string;
  ifDenied: readonly string[];
  legalBasis: string;
  sources: readonly Source[];
  /** "Bom saber": detalhes úteis e alertas. */
  goodToKnow?: readonly string[];
  /** Artigos relacionados (slug de articles.ts). */
  relatedArticles?: readonly string[];
  /** Atalhos para outras áreas do app. */
  appLinks?: readonly AppLink[];
};

export const RIGHTS: readonly RightGuide[] = [
  {
    key: "lei-berenice-piana",
    emoji: "📜",
    title: "Lei Berenice Piana: autismo é deficiência",
    summary: "A lei que garante à pessoa autista os mesmos direitos de qualquer pessoa com deficiência.",
    category: "BASE",
    whoCanGet:
      "Toda pessoa com diagnóstico de transtorno do espectro autista (TEA), de qualquer idade e com qualquer nível de suporte.",
    steps: [
      "Guarde o laudo ou relatório médico com o diagnóstico. Peça que ele traga o código CID e, se possível, como o autismo afeta o dia a dia da criança.",
      "Faça cópias e guarde também uma versão digital (foto ou PDF). Quase todo pedido de direito começa por esse documento.",
      "Leia os outros itens deste guia: a lei é a base para pedir a CIPTEA, atendimento prioritário, apoio na escola, benefícios e cobertura de terapias.",
      "Quando um direito for negado, cite a Lei nº 12.764/2012 e peça a resposta por escrito.",
    ],
    documents: [
      "Laudo ou relatório médico com o diagnóstico (com o código CID)",
      "Certidão de nascimento ou RG da criança",
      "CPF da criança",
    ],
    whereToGo:
      "A lei vale em todo o Brasil e não depende de pedido para valer. Ela é a base dos pedidos feitos a escolas, planos de saúde, INSS, prefeituras e governos estaduais.",
    ifDenied: [
      "Peça a negativa por escrito, com o motivo.",
      "Procure a Defensoria Pública, o Ministério Público ou um advogado.",
      "Quando o direito de uma criança é desrespeitado, o Conselho Tutelar também pode ser acionado.",
    ],
    legalBasis:
      "Lei nº 12.764/2012 (Política Nacional de Proteção dos Direitos da Pessoa com Transtorno do Espectro Autista), art. 1º, § 2º: a pessoa com TEA é considerada pessoa com deficiência para todos os efeitos legais. Lei nº 13.146/2015 (Lei Brasileira de Inclusão).",
    sources: [SRC.lei12764, SRC.lei13146],
    goodToKnow: [
      "A lei leva o nome de Berenice Piana, mãe de um jovem autista que lutou pela sua aprovação.",
      "Entre os direitos que a lei lista estão o diagnóstico precoce (mesmo que ainda não definitivo), o atendimento multiprofissional e o acesso à educação, à moradia, ao trabalho, à previdência e à assistência social.",
      "Alguns órgãos pedem laudo recente. Pergunte antes de ir, para não perder a viagem.",
    ],
    relatedArticles: ["primeiros-passos-depois-do-diagnostico"],
  },
  {
    key: "ciptea",
    emoji: "🪪",
    title: "CIPTEA: carteira de identificação do autista",
    summary: "Documento gratuito que identifica a pessoa autista e facilita o atendimento prioritário.",
    category: "BASE",
    whoCanGet:
      "Pessoas com diagnóstico de TEA, de qualquer idade. Para crianças, quem pede é a mãe, o pai ou o responsável legal.",
    steps: [
      "Descubra quem emite a CIPTEA onde você mora: pode ser o governo do estado ou a prefeitura. Pesquise “CIPTEA” com o nome do seu estado ou cidade, ou pergunte no CRAS.",
      "Separe os documentos da lista abaixo. Em muitos lugares o pedido é feito pela internet, com fotos dos documentos.",
      "Faça o pedido e anote o número de protocolo no acompanhamento desta página.",
      "Quando a carteira chegar, confira os dados e guarde uma foto dela no celular.",
      "Fique de olho na validade: pela lei federal, a CIPTEA vale por 5 anos e é renovada mantendo o mesmo número.",
    ],
    documents: [
      "Relatório ou laudo médico com o código CID do TEA",
      "Certidão de nascimento ou RG e CPF da criança",
      "Documento com foto e CPF do responsável",
      "Comprovante de residência",
      "Foto 3x4 recente da criança (alguns lugares pedem)",
    ],
    whereToGo:
      "Órgãos estaduais ou municipais responsáveis pelos direitos da pessoa com deficiência (secretarias, centrais de atendimento ao cidadão ou sites oficiais). O caminho muda de um lugar para outro.",
    ifDenied: [
      "Peça a resposta por escrito.",
      "A emissão é gratuita: não aceite cobrança.",
      "Se o seu estado ou cidade ainda não emite, registre reclamação na ouvidoria e procure a Defensoria Pública ou o Ministério Público.",
    ],
    legalBasis: "Lei nº 13.977/2020 (Lei Romeo Mion), que criou a CIPTEA e a incluiu na Lei nº 12.764/2012.",
    sources: [SRC.lei13977, SRC.lei12764],
    goodToKnow: [
      "A carteira existe para garantir atenção integral, pronto atendimento e prioridade em serviços públicos e privados, principalmente de saúde, educação e assistência social.",
      "Ter a CIPTEA não é obrigatório para ter direitos: o laudo continua valendo. Mas a carteira evita ter que mostrar o laudo toda hora.",
      "Alguns estados e cidades têm carteiras próprias, com outros nomes, que cumprem a mesma função.",
    ],
  },
  {
    key: "bpc-loas",
    emoji: "💰",
    title: "BPC/LOAS: benefício de um salário mínimo",
    summary:
      "Benefício mensal de um salário mínimo, pago pelo INSS à pessoa com deficiência de família de baixa renda. Não precisa ter contribuído.",
    category: "RENDA",
    whoCanGet:
      "Pessoa com deficiência — o que inclui o autismo —, de qualquer idade, de família com renda baixa. Em regra, a renda da família por pessoa deve ser de até 1/4 do salário mínimo, com possibilidade de análise de outros fatores (como os gastos com a saúde da criança). O INSS avalia se a deficiência causa impedimento de longo prazo.",
    steps: [
      "Inscreva a família no Cadastro Único (CadÚnico) no CRAS ou no posto de cadastro da sua cidade — ou atualize, se já tiver. Todas as pessoas da casa precisam ter CPF.",
      "Confira se os dados do CadÚnico batem com a realidade (quem mora na casa e a renda de cada um). Dados diferentes são um motivo comum de negativa.",
      "Faça o pedido no aplicativo ou site Meu INSS (procure por “BPC” ou “Benefício Assistencial à Pessoa com Deficiência”) ou pelo telefone 135.",
      "Anote o número do protocolo e acompanhe pelo Meu INSS. Responda às exigências (pedidos de documentos) dentro do prazo.",
      "Vá à perícia médica e à avaliação social. Leve laudos, relatórios das terapias e receitas. Conte como é o dia a dia: o que a criança consegue e não consegue fazer, as crises e os cuidados que exige.",
      "Depois da concessão, mantenha o CadÚnico atualizado: o benefício é revisto de tempos em tempos.",
    ],
    documents: [
      "Documento com foto e CPF do responsável",
      "Certidão de nascimento e CPF da criança",
      "CPF de todas as pessoas da casa",
      "Inscrição no CadÚnico atualizada",
      "Laudos, relatórios médicos e de terapias, receitas e exames",
      "Comprovantes de gastos com saúde (podem ajudar na análise)",
    ],
    whereToGo:
      "Meu INSS (site ou aplicativo) ou telefone 135. O Cadastro Único é feito no CRAS ou no posto de cadastro da prefeitura.",
    ifDenied: [
      "Leia o motivo da negativa no Meu INSS.",
      "Você pode recorrer pelo próprio Meu INSS, dentro do prazo informado na decisão (em geral, 30 dias).",
      "Se a situação da família mudou, também é possível fazer um novo pedido.",
      "Para ir à Justiça sem pagar advogado, procure a Defensoria Pública da União (DPU), que cuida dos casos contra o INSS. O Juizado Especial Federal também recebe esse tipo de causa.",
    ],
    legalBasis: "Lei nº 8.742/1993 (Lei Orgânica da Assistência Social — LOAS), art. 20. Lei nº 12.764/2012.",
    sources: [SRC.lei8742, SRC.inss, SRC.meuInss, SRC.mds],
    goodToKnow: [
      "O BPC não é aposentadoria: não paga 13º e não deixa pensão.",
      "Não é preciso ter contribuído para o INSS, e não há idade mínima: criança pode receber.",
      "Desconfie de quem cobra para “garantir” o benefício. O pedido é gratuito e pode ser feito por você mesma.",
    ],
  },
  {
    key: "plano-de-saude",
    emoji: "🏥",
    title: "Plano de saúde: terapias sem limite de sessões",
    summary:
      "O plano de saúde precisa cobrir as terapias para autismo indicadas pelo médico, sem limite de número de sessões.",
    category: "SAUDE",
    whoCanGet:
      "Crianças com plano de saúde regulamentado pela ANS (a maioria dos contratos feitos a partir de 1999 ou adaptados à Lei dos Planos de Saúde), com prescrição do médico que as acompanha.",
    steps: [
      "Peça ao médico que acompanha a criança (neuropediatra, psiquiatra infantil ou pediatra) uma prescrição detalhada: quais terapias, quantas sessões por semana e por quanto tempo, com o diagnóstico.",
      "Envie o pedido de autorização ao plano pelos canais oficiais (aplicativo, site, central ou atendimento presencial) e anote sempre o número de protocolo.",
      "Pergunte quais clínicas da rede atendem e em quanto tempo. A ANS define prazos máximos de atendimento — por exemplo, 10 dias úteis para sessões com fonoaudiólogo, psicólogo, terapeuta ocupacional e fisioterapeuta.",
      "Se o plano negar, demorar além do prazo ou limitar as sessões, peça a negativa por escrito, com o motivo e a cláusula do contrato ou a norma usada. O app tem um modelo pronto.",
      "Registre reclamação na ANS pelo Disque ANS 0800 701 9656 ou pelo site. A ANS notifica a operadora para resolver.",
      "Guarde tudo: prescrições, protocolos, e-mails, negativas e a frequência das terapias (a agenda do app ajuda nisso).",
    ],
    documents: [
      "Carteirinha do plano e documento da criança",
      "Prescrição médica com diagnóstico, terapias, frequência e duração",
      "Relatórios das terapias (quando houver)",
      "Números de protocolo de todos os contatos com o plano",
    ],
    whereToGo:
      "Primeiro, a própria operadora (central, aplicativo, ouvidoria). Se não resolver: ANS, pelo Disque ANS 0800 701 9656 ou pelo site gov.br/ans. O Procon também recebe reclamações.",
    ifDenied: [
      "Peça a negativa por escrito — as regras da ANS garantem esse direito ao beneficiário.",
      "Registre reclamação na ANS informando o protocolo da operadora.",
      "Procure a Defensoria Pública do seu estado ou um advogado. Em casos urgentes, a Justiça pode decidir rápido, com uma liminar.",
    ],
    legalBasis:
      "Lei nº 9.656/1998 (Lei dos Planos de Saúde). Resoluções Normativas da ANS nº 539/2022 (cobertura do método ou técnica indicado pelo médico para transtornos globais do desenvolvimento, como o TEA) e nº 541/2022 (fim do limite de sessões com psicólogo, fonoaudiólogo, terapeuta ocupacional e fisioterapeuta). Lei nº 12.764/2012.",
    sources: [SRC.ans, SRC.lei9656, SRC.lei12764],
    goodToKnow: [
      "Desde 2022 não há limite de número de sessões com fonoaudiólogo, psicólogo, terapeuta ocupacional e fisioterapeuta, para nenhum beneficiário.",
      "Para pessoas com TEA, o plano deve cobrir o método ou a técnica indicados pelo médico assistente.",
      "O plano não pode recusar a entrada de alguém por ser pessoa com deficiência. Se for contratar um plano agora, leia as regras de carência e de doença preexistente no site da ANS.",
      "Se não houver profissional na rede dentro do prazo, as regras da ANS obrigam a operadora a oferecer uma alternativa. Conte isso na reclamação.",
    ],
    appLinks: [{ href: "/agenda", label: "Agenda: frequência das terapias" }],
  },
  {
    key: "terapias-sus",
    emoji: "🩺",
    title: "Terapias e acompanhamento pelo SUS",
    summary: "O SUS oferece avaliação e terapias para crianças autistas. A porta de entrada é a Unidade Básica de Saúde.",
    category: "SAUDE",
    whoCanGet: "Toda criança, com ou sem diagnóstico fechado. Suspeita de autismo já é motivo para pedir avaliação.",
    steps: [
      "Vá à Unidade Básica de Saúde (UBS, o “postinho”) mais perto de casa com o Cartão Nacional de Saúde (Cartão SUS) da criança. Se ainda não tiver, ele é feito na própria UBS.",
      "Na consulta com o pediatra ou o médico de família, conte o que você observa. Leve vídeos curtos e o diário do app. Peça o encaminhamento.",
      "O encaminhamento pode ser para neuropediatra ou psiquiatra infantil, para um CER (Centro Especializado em Reabilitação), para o CAPSi (Centro de Atenção Psicossocial Infantojuvenil) ou para serviços conveniados, conforme a organização da sua cidade.",
      "Pergunte como funciona a fila (regulação) e anote o número da solicitação. Volte à UBS se demorar muito sem notícia.",
      "Enquanto espera, peça orientações à equipe da UBS e pergunte se o CAPSi da sua cidade atende sem encaminhamento — em muitos lugares, atende.",
      "Se o tratamento só existir em outra cidade, pergunte na Secretaria Municipal de Saúde sobre o Tratamento Fora de Domicílio (TFD), que pode ajudar com o transporte.",
    ],
    documents: [
      "Cartão SUS da criança",
      "Documento da criança e do responsável",
      "Comprovante de residência",
      "Laudos, relatórios e exames que já tiver",
      "Caderneta da Criança",
    ],
    whereToGo:
      "UBS do seu bairro → encaminhamento para CER, CAPSi, ambulatório de especialidades ou serviço conveniado. Dúvidas e reclamações: Secretaria Municipal de Saúde e Ouvidoria do SUS (Disque Saúde 136).",
    ifDenied: [
      "Peça por escrito o motivo e a previsão de atendimento.",
      "Registre na Ouvidoria do SUS (136) ou na ouvidoria da sua cidade.",
      "Procure a Defensoria Pública do seu estado ou o Ministério Público. A saúde é um direito garantido pela Constituição.",
    ],
    legalBasis:
      "Constituição Federal, art. 196 (a saúde é direito de todos e dever do Estado). Lei nº 8.080/1990 (Lei do SUS). Lei nº 12.764/2012 (diagnóstico precoce e atendimento multiprofissional).",
    sources: [SRC.saude, SRC.constituicao, SRC.lei8080, SRC.lei12764],
    goodToKnow: [
      "Os CER fazem parte da Rede de Cuidados à Pessoa com Deficiência e costumam reunir várias terapias no mesmo lugar.",
      "O CAPSi cuida da saúde mental de crianças e adolescentes. Onde não há CAPSi, o CAPS da cidade ou a UBS fazem esse papel.",
      "A Lei Berenice Piana garante o diagnóstico precoce, “ainda que não definitivo”: o cuidado pode começar antes do laudo final.",
    ],
    relatedArticles: ["primeiros-passos-depois-do-diagnostico"],
    appLinks: [{ href: "/sinais", label: "Sinais de alerta e próximos passos da avaliação" }],
  },
  {
    key: "matricula-escolar",
    emoji: "🏫",
    title: "Matrícula na escola: ninguém pode recusar",
    summary:
      "Escolas públicas e particulares não podem recusar a matrícula de uma criança por ela ser autista nem cobrar a mais por isso.",
    category: "ESCOLA",
    whoCanGet:
      "Toda criança autista, em escola pública ou particular, em qualquer etapa (creche, pré-escola, ensino fundamental e médio).",
    steps: [
      "Faça a matrícula normalmente, no mesmo prazo e do mesmo jeito que as outras famílias.",
      "Você pode contar sobre o diagnóstico para a escola se preparar. O laudo não é condição para fazer a matrícula.",
      "Se a escola disser que “não tem vaga para autista”, que “não está preparada” ou pedir um valor extra, peça que isso seja escrito e assinado — ou anote data, horário e nome de quem atendeu.",
      "Em escola pública, procure a Secretaria de Educação do município ou do estado. Em escola particular, além da Secretaria de Educação, você pode procurar o Procon.",
      "Se a recusa continuar, procure o Ministério Público (promotoria da educação ou da pessoa com deficiência), o Conselho Tutelar ou a Defensoria Pública.",
    ],
    documents: [
      "Os mesmos documentos pedidos a todos os alunos (certidão, comprovante de residência, carteira de vacinação etc.)",
      "Relatórios da equipe de saúde, se quiser compartilhar (ajudam a escola a se preparar)",
    ],
    whereToGo:
      "Secretaria da escola. Se houver recusa: Secretaria de Educação, Conselho Tutelar, Ministério Público, Defensoria Pública e, para escolas particulares, Procon.",
    ifDenied: [
      "Registre a recusa por escrito (ou anote data, horário e nome de quem atendeu).",
      "Leve o caso à Secretaria de Educação e ao Ministério Público.",
      "Recusar matrícula por causa da deficiência é crime previsto em lei, e o gestor que recusa a matrícula de aluno autista pode ser multado.",
      "A Defensoria Pública pode ajudar de graça.",
    ],
    legalBasis:
      "Lei nº 12.764/2012, art. 7º (multa ao gestor escolar que recusar a matrícula). Lei nº 13.146/2015 (Lei Brasileira de Inclusão), arts. 27 e 28 (educação inclusiva e proibição de cobrança de valores adicionais em escolas particulares). Lei nº 7.853/1989 (crime de recusar matrícula em razão da deficiência).",
    sources: [SRC.lei12764, SRC.lei13146, SRC.lei7853, SRC.mec],
    goodToKnow: [
      "Escolas particulares não podem cobrar taxa extra, mensalidade maior ou exigir que a família pague o profissional de apoio.",
      "Converse com a escola com calma e por escrito: muitas situações se resolvem com diálogo e informação.",
    ],
    relatedArticles: ["escola-e-inclusao"],
  },
  {
    key: "profissional-de-apoio",
    emoji: "🤝",
    title: "Profissional de apoio na escola",
    summary:
      "Quando a criança precisa, a escola deve oferecer um profissional de apoio (acompanhante), sem custo para a família.",
    category: "ESCOLA",
    whoCanGet:
      "Aluno autista matriculado em classe comum quando houver necessidade comprovada de apoio em comunicação, interação, locomoção, alimentação, higiene ou cuidados pessoais.",
    steps: [
      "Peça ao médico e às terapeutas um relatório que explique em quais momentos a criança precisa de apoio na escola (por exemplo: alimentação, banheiro, transições, regulação nas crises, segurança).",
      "Faça o pedido por escrito à direção da escola e guarde uma via com a data de recebimento. Use o modelo pronto do app.",
      "Peça uma reunião para combinar como será o apoio e como ele entra no plano da criança (PEI).",
      "Escola pública: se a resposta demorar, procure a Secretaria de Educação. Escola particular: o custo é da escola, não da família.",
      "Acompanhe: o profissional deve apoiar a participação da criança na turma, não isolá-la.",
    ],
    documents: [
      "Laudo ou relatório médico",
      "Relatórios das terapias com as necessidades na escola",
      "Pedido por escrito, com protocolo ou data de recebimento",
    ],
    whereToGo: "Direção da escola e, na rede pública, Secretaria de Educação (setor de educação especial ou inclusiva).",
    ifDenied: [
      "Peça a negativa por escrito, com o motivo.",
      "Leve à Secretaria de Educação e, se não resolver, ao Ministério Público ou à Defensoria Pública.",
      "Escola particular que cobra pelo profissional de apoio descumpre a Lei Brasileira de Inclusão.",
    ],
    legalBasis:
      "Lei nº 12.764/2012, art. 3º, parágrafo único (acompanhante especializado em casos de comprovada necessidade). Lei nº 13.146/2015 (Lei Brasileira de Inclusão), art. 28 (profissional de apoio escolar). Decreto nº 8.368/2014.",
    sources: [SRC.lei12764, SRC.lei13146, SRC.dec8368, SRC.mec],
    goodToKnow: [
      "O profissional de apoio escolar é diferente do acompanhante terapêutico (AT) da equipe de saúde. A entrada do AT na escola depende de combinação com a escola.",
      "O nome muda de rede para rede: cuidador, auxiliar, mediador, acompanhante, profissional de apoio.",
      "Nem toda criança autista precisa de apoio individual o tempo todo. O que vale é a necessidade real da criança.",
    ],
    relatedArticles: ["escola-e-inclusao"],
  },
  {
    key: "pei-e-aee",
    emoji: "📝",
    title: "PEI e AEE: plano e apoio pedagógico",
    summary:
      "A escola deve planejar como a criança vai aprender (PEI) e oferecer o atendimento educacional especializado (AEE).",
    category: "ESCOLA",
    whoCanGet: "Estudantes com deficiência, incluindo autistas, em escolas públicas e particulares.",
    steps: [
      "Peça uma reunião com a coordenação pedagógica para montar o plano da criança. Muitas redes chamam de PEI (Plano Educacional Individualizado); outras usam nomes diferentes.",
      "Leve o que você sabe: como a criança se comunica, o que ajuda, o que atrapalha e os relatórios das terapias. A carta de apresentação do app pode ajudar.",
      "Combine metas possíveis, adaptações de atividades e de avaliações, materiais visuais, rotina antecipada e o que fazer nas crises.",
      "Pergunte sobre o AEE: ele é feito por professor especializado, em geral na sala de recursos multifuncionais e no contraturno. Ele complementa a aula — não substitui a turma.",
      "Peça uma cópia do plano e combine revisões (por exemplo, a cada bimestre ou semestre).",
    ],
    documents: [
      "Relatórios da equipe de saúde e das terapias (ajudam, mas o AEE não depende de laudo)",
      "Pedido por escrito",
    ],
    whereToGo:
      "Coordenação pedagógica e direção da escola. Na rede pública, também a Secretaria de Educação (setor de educação especial ou inclusiva).",
    ifDenied: [
      "Faça o pedido por escrito e guarde o protocolo.",
      "Procure a Secretaria de Educação.",
      "Se não resolver, procure o Ministério Público ou a Defensoria Pública.",
    ],
    legalBasis:
      "Constituição Federal, art. 208, III (atendimento educacional especializado). Lei nº 9.394/1996 (LDB), capítulo da Educação Especial. Lei nº 13.146/2015 (Lei Brasileira de Inclusão), art. 28. Decreto nº 7.611/2011.",
    sources: [SRC.constituicao, SRC.lei9394, SRC.lei13146, SRC.dec7611, SRC.mec],
    goodToKnow: [
      "O MEC orienta que o laudo médico não seja exigido para o AEE, porque esse atendimento é pedagógico, não clínico.",
      "Adaptar não é facilitar demais: é dar à criança meios de aprender e de mostrar o que sabe.",
      "A família tem o direito de participar da vida escolar e de ser informada sobre o plano.",
    ],
    relatedArticles: ["escola-e-inclusao"],
    appLinks: [{ href: "/crianca", label: "Ficha da criança (usada na carta de apresentação)" }],
  },
  {
    key: "atendimento-prioritario",
    emoji: "⏩",
    title: "Atendimento prioritário",
    summary:
      "Filas preferenciais e atendimento prioritário em serviços públicos e privados, para a criança e para quem a acompanha.",
    category: "DIA_A_DIA",
    whoCanGet: "Pessoas com deficiência, incluindo as autistas, e seus acompanhantes.",
    steps: [
      "Tenha sempre à mão um documento que comprove o diagnóstico: a CIPTEA é o mais prático; uma cópia do laudo também serve.",
      "Ao chegar, peça o atendimento prioritário com calma. Se ajudar, explique em uma frase: “Ele é autista e esperar muito tempo pode provocar uma crise”.",
      "Em consultas e exames, peça também adaptações: espera em local mais calmo, primeiro horário do dia ou horário de menos movimento. O modelo de pedido do app ajuda.",
      "Se negarem, peça para falar com o responsável e anote nome, data e local.",
    ],
    documents: ["CIPTEA ou cópia do laudo médico", "Documento da criança"],
    whereToGo:
      "Vale em órgãos públicos, bancos, empresas de serviços públicos, hospitais, clínicas, laboratórios, comércio e outros locais de atendimento ao público.",
    ifDenied: [
      "Peça para falar com a gerência ou com a ouvidoria do local.",
      "Registre reclamação no Procon (serviços privados) ou na ouvidoria do órgão público.",
      "Em casos graves, procure a Defensoria Pública ou o Ministério Público.",
    ],
    legalBasis:
      "Lei nº 10.048/2000 (atendimento prioritário). Lei nº 13.146/2015 (Lei Brasileira de Inclusão), art. 9º. Lei nº 12.764/2012. Lei nº 13.977/2020 (CIPTEA).",
    sources: [SRC.lei10048, SRC.lei13146, SRC.lei13977, SRC.lei14624],
    goodToKnow: [
      "Pela Lei Brasileira de Inclusão, a prioridade se estende ao acompanhante da pessoa com deficiência.",
      "O cordão de girassol (Lei nº 14.624/2023) identifica deficiências ocultas, como o autismo. O uso é opcional e não substitui o documento, se ele for pedido.",
      "A criança não precisa “parecer” autista para ter prioridade. O direito vale pelo diagnóstico.",
    ],
    appLinks: [{ href: "/crianca/cartao", label: "Cartão de apresentação da criança" }],
  },
  {
    key: "isencao-ipi-veiculo",
    emoji: "🚗",
    title: "Isenção de IPI na compra do carro",
    summary:
      "A pessoa autista — no caso da criança, representada pelo responsável — pode comprar carro novo sem IPI. O pedido é feito pela internet, no sistema da Receita Federal.",
    category: "CARRO",
    whoCanGet:
      "Pessoas autistas, inclusive crianças, representadas pelo responsável legal. O carro é comprado e registrado em nome da criança, e outras pessoas podem ser indicadas para dirigir.",
    steps: [
      "Antes de tudo, confira as regras atuais no site da Receita Federal: o valor máximo do carro, o tempo mínimo entre uma compra e outra e a validade da isenção mudam com frequência (inclusive com a reforma tributária).",
      "Providencie o laudo de avaliação no modelo exigido pela Receita. Veja no site quais serviços e profissionais podem emiti-lo.",
      "Faça o pedido no SISEN (Sistema de Concessão Eletrônica de Isenção IPI/IOF), pelo site da Receita Federal, com a conta gov.br do responsável.",
      "Acompanhe a análise pelo próprio sistema. Com a autorização aprovada, apresente-a na concessionária na hora da compra.",
      "O carro precisa ficar com a família por um tempo mínimo; se for vendido antes, pode ser preciso pagar o imposto. Confira as condições no site da Receita.",
    ],
    documents: [
      "Laudo de avaliação no modelo da Receita Federal",
      "Documentos e CPF da criança e do responsável",
      "Documento que comprove a representação legal (certidão de nascimento ou termo de guarda, tutela ou curatela)",
      "Dados de quem vai dirigir, quando for o caso",
      "Conta gov.br do responsável",
    ],
    whereToGo:
      "Receita Federal — SISEN, no site gov.br/receitafederal. A isenção de ICMS na compra de carro novo, quando existe, é pedida à Secretaria da Fazenda (SEFAZ) do estado, com regras próprias.",
    ifDenied: [
      "Leia o motivo no SISEN e corrija o que for possível — muitas negativas são por documento incompleto.",
      "Você pode contestar a decisão; o prazo e a forma aparecem na própria decisão.",
      "Para orientação gratuita, procure a Defensoria Pública da União (DPU).",
    ],
    legalBasis:
      "Lei nº 8.989/1995 (isenção de IPI na compra de veículos). Lei nº 8.383/1991 (isenção de IOF, restrita a pessoas com deficiência física).",
    sources: [SRC.lei8989, SRC.receita, SRC.lei8383],
    goodToKnow: [
      "Para autistas, a isenção federal é a do IPI. A isenção de IOF no financiamento existe só para a pessoa com deficiência física que vai dirigir um carro adaptado — em geral, não se aplica quando o carro é para uma criança autista.",
      "Cuidado com quem cobra caro e promete rapidez: o pedido pode ser feito pela própria família.",
      "A isenção de IPVA é outra, estadual (veja o item sobre IPVA).",
    ],
  },
  {
    key: "isencao-ipva",
    emoji: "🚙",
    title: "Isenção de IPVA",
    summary: "Muitos estados isentam de IPVA o carro de pessoa autista. As regras são de cada estado.",
    category: "CARRO",
    whoCanGet:
      "Depende da lei do seu estado. Muitos estados incluem pessoas autistas, às vezes com limite de valor do carro, exigência de que o carro esteja em nome da pessoa com deficiência e limite de um carro por pessoa.",
    steps: [
      "Procure no site da Secretaria da Fazenda (SEFAZ) do seu estado por “isenção de IPVA pessoa com deficiência” ou “autismo”.",
      "Confira quem tem direito, o valor máximo do veículo, os documentos e se o pedido é pela internet ou presencial.",
      "Separe o laudo no modelo pedido pelo estado (alguns estados têm formulário próprio).",
      "Faça o pedido e anote o protocolo. Em muitos estados é preciso renovar a isenção de tempos em tempos.",
    ],
    documents: [
      "Laudo médico (às vezes em modelo próprio do estado)",
      "Documentos da criança e do responsável",
      "Documento do veículo (CRLV) ou nota fiscal",
      "Documento que comprove a representação legal",
    ],
    whereToGo: "Secretaria da Fazenda (SEFAZ) ou Detran do seu estado — varia de estado para estado.",
    ifDenied: [
      "Peça a decisão por escrito e veja se cabe recurso, no prazo informado.",
      "Procure a Defensoria Pública do seu estado para orientação gratuita.",
    ],
    legalBasis:
      "Lei do IPVA de cada estado (as regras variam). A Lei nº 12.764/2012 garante que a pessoa autista é pessoa com deficiência para todos os efeitos legais.",
    sources: [SRC.lei12764, SRC.lei13146],
    goodToKnow: [
      "Ter comprado o carro com isenção de IPI não garante a isenção de IPVA: são pedidos separados.",
      "Algumas cidades também oferecem cartão de estacionamento em vaga especial ou isenção de rodízio. Pergunte na prefeitura ou no órgão de trânsito.",
    ],
  },
  {
    key: "passe-livre",
    emoji: "🚌",
    title: "Passe livre no transporte",
    summary:
      "Viagens gratuitas de ônibus, trem ou barco entre estados para pessoa com deficiência de baixa renda. Cidades e estados têm passes próprios.",
    category: "DIA_A_DIA",
    whoCanGet:
      "Passe Livre interestadual: pessoa com deficiência comprovadamente carente (em regra, renda familiar de até 1 salário mínimo por pessoa — confirme o critério atual no gov.br). Passes municipais e estaduais: as regras variam.",
    steps: [
      "Para viagens entre estados, faça o pedido do Passe Livre pela internet, no portal gov.br (serviço do Ministério dos Transportes).",
      "Envie os documentos pedidos, incluindo o atestado no modelo do programa (veja no gov.br quem pode preenchê-lo), e informe se a criança precisa de acompanhante.",
      "Com a carteira aprovada, reserve a passagem diretamente na empresa de ônibus, trem ou barco, com a antecedência exigida. O número de lugares gratuitos por viagem é limitado.",
      "Para ônibus da cidade ou do estado, procure a prefeitura, a empresa de transporte ou o órgão estadual: cada lugar tem o seu cartão e as suas regras.",
    ],
    documents: [
      "Documento e CPF da criança e do responsável",
      "Atestado ou laudo da equipe de saúde, no modelo exigido",
      "Comprovante de renda da família ou inscrição no CadÚnico",
      "Comprovante de residência",
    ],
    whereToGo:
      "Interestadual: gov.br (Passe Livre — Ministério dos Transportes). Municipal e estadual: prefeitura, secretaria de transportes ou empresa de transporte da sua região.",
    ifDenied: [
      "Peça a negativa por escrito.",
      "Empresa que recusar viagem com Passe Livre válido pode ser denunciada à ANTT (ônibus interestaduais) e ao Ministério dos Transportes.",
      "Procure a Defensoria Pública da União para o passe interestadual e a Defensoria Pública do estado para os passes locais.",
    ],
    legalBasis: "Lei nº 8.899/1994 (Passe Livre interestadual). Leis estaduais e municipais para os passes locais.",
    sources: [SRC.lei8899, SRC.transportes],
    goodToKnow: [
      "O Passe Livre interestadual vale para ônibus, trem e barco convencionais — não vale para avião.",
      "A carteira indica se a pessoa tem direito a acompanhante.",
      "Reserve com antecedência: os lugares gratuitos são poucos por viagem.",
    ],
  },
  {
    key: "meia-entrada",
    emoji: "🎟️",
    title: "Meia-entrada em cinema, shows e eventos",
    summary:
      "Pessoas com deficiência pagam meia-entrada em cinemas, teatros, shows e eventos esportivos — e o acompanhante também, quando necessário.",
    category: "DIA_A_DIA",
    whoCanGet: "Pessoas com deficiência, incluindo as autistas, e um acompanhante quando a presença dele for necessária.",
    steps: [
      "Leve um documento que comprove a deficiência na compra do ingresso e na entrada do evento.",
      "Pela regulamentação federal, a comprovação é feita com o cartão do BPC ou com documento do INSS. Na prática, muitos lugares aceitam também a CIPTEA ou o laudo, e leis estaduais e municipais podem ampliar as formas de comprovar. Pergunte antes.",
      "Compre cedo: a lei garante a meia-entrada para 40% dos ingressos de cada evento.",
      "Na compra pela internet, veja como o site pede a comprovação.",
    ],
    documents: ["CIPTEA, laudo ou cartão do BPC", "Documento com foto do acompanhante"],
    whereToGo:
      "Bilheterias e sites de venda de ingressos de cinemas, teatros, shows e eventos esportivos, culturais, educativos e de lazer.",
    ifDenied: [
      "Peça para falar com o responsável pelo evento e cite a Lei nº 12.933/2013.",
      "Registre reclamação no Procon da sua cidade ou do seu estado.",
    ],
    legalBasis: "Lei nº 12.933/2013 (meia-entrada). Decreto nº 8.537/2015 (regulamentação).",
    sources: [SRC.lei12933, SRC.dec8537],
    goodToKnow: [
      "O direito do acompanhante vale quando a pessoa com deficiência precisa de acompanhamento.",
      "Muitos cinemas e teatros fazem sessões adaptadas, com luz mais acesa e som mais baixo. Vale perguntar.",
    ],
  },
  {
    key: "horario-especial-servidor",
    emoji: "⏰",
    title: "Horário especial para servidor público",
    summary:
      "Servidor público federal com filho ou dependente com deficiência pode ter horário especial, sem precisar compensar as horas.",
    category: "RENDA",
    whoCanGet:
      "Servidor público federal (Lei nº 8.112/1990) que tenha cônjuge, filho ou dependente com deficiência, quando a necessidade for comprovada por junta médica oficial. Para servidores estaduais e municipais, veja “Bom saber”.",
    steps: [
      "Procure o setor de gestão de pessoas (RH) do seu órgão e pergunte como pedir o horário especial.",
      "Junte laudo e relatórios que mostrem a rotina de cuidados e de terapias da criança (os horários das terapias ajudam).",
      "Faça o pedido por escrito e guarde o protocolo.",
      "Compareça à junta médica oficial quando for chamada.",
      "Com o direito reconhecido, combine o novo horário com a chefia, por escrito.",
    ],
    documents: [
      "Laudo e relatórios médicos e das terapias",
      "Comprovante de dependência (por exemplo, certidão de nascimento)",
      "Agenda das terapias",
      "Requerimento por escrito",
    ],
    whereToGo: "Setor de gestão de pessoas (RH) do órgão onde você trabalha.",
    ifDenied: [
      "Peça a decisão por escrito e apresente recurso administrativo.",
      "Procure o sindicato da sua categoria, a Defensoria Pública ou um advogado.",
    ],
    legalBasis:
      "Lei nº 8.112/1990, art. 98, §§ 2º e 3º, com a redação dada pela Lei nº 13.370/2016 (horário especial sem compensação de horário).",
    sources: [SRC.lei8112, SRC.lei13370],
    goodToKnow: [
      "Antes de 2016, o servidor com filho com deficiência precisava compensar as horas. Com a Lei nº 13.370/2016, a compensação deixou de ser exigida.",
      "Servidores estaduais e municipais: o Supremo Tribunal Federal reconheceu, em decisão de repercussão geral (Tema 1097), que a mesma regra se aplica a eles. Leve essa informação ao RH.",
      "Quem trabalha com carteira assinada (CLT) não tem uma regra geral de redução de jornada na lei federal. Converse com o RH e com o sindicato e confira os acordos e convenções coletivas, que às vezes trazem regras melhores.",
    ],
    appLinks: [{ href: "/agenda", label: "Agenda: horários das terapias" }],
  },
  {
    key: "saude-mental-apoio-familia",
    emoji: "💛",
    title: "Saúde mental e apoio à família",
    summary: "Cuidar de quem cuida também é direito: CAPSi, CRAS e outros serviços apoiam a criança e a família.",
    category: "SAUDE",
    whoCanGet: "A criança autista e toda a família — inclusive você.",
    steps: [
      "Para a criança: o CAPSi (Centro de Atenção Psicossocial Infantojuvenil) cuida de crianças e adolescentes em sofrimento psíquico intenso. Onde não há CAPSi, procure o CAPS da cidade ou a UBS.",
      "Para a família: o CRAS (Centro de Referência de Assistência Social) faz o Cadastro Único, orienta sobre benefícios como o BPC e acompanha famílias.",
      "Para você: conte na UBS como você está. Cansaço extremo, tristeza que não passa e ansiedade merecem cuidado, e você pode ser encaminhada para atendimento em saúde mental.",
      "Procure grupos de apoio de mães e famílias (associações, ONGs, grupos ligados ao CAPSi ou ao CER). Trocar experiências com quem vive o mesmo alivia muito.",
      "Em situação de violência ou de violação de direitos, o CREAS e o Conselho Tutelar podem ajudar.",
    ],
    documents: ["Documento com foto e CPF", "Comprovante de residência", "Cartão SUS"],
    whereToGo:
      "CAPSi ou CAPS, UBS, CRAS e CREAS da sua cidade. Em sofrimento emocional intenso: CVV, ligação gratuita para 188, a qualquer hora. Em emergência: SAMU 192.",
    ifDenied: [
      "Peça orientação na Secretaria de Saúde ou de Assistência Social da sua cidade.",
      "Registre na Ouvidoria do SUS (Disque Saúde 136).",
      "Procure a Defensoria Pública ou o Ministério Público.",
    ],
    legalBasis:
      "Lei nº 10.216/2001 (direitos das pessoas com transtornos mentais e modelo de atenção em saúde mental). Lei nº 8.742/1993 (LOAS). Lei nº 12.764/2012.",
    sources: [SRC.lei10216, SRC.saude, SRC.mds, SRC.lei8742],
    goodToKnow: [
      "Pedir ajuda não é fraqueza. Uma mãe cuidada cuida melhor — e merece cuidado por ela mesma.",
      "No app, a área Cuidar de mim tem um check-in rápido e um exercício de respiração só para você.",
    ],
    relatedArticles: ["cuidar-de-quem-cuida", "irmaos-e-familia"],
    appLinks: [{ href: "/cuidar", label: "Cuidar de mim" }],
  },
];

const BY_KEY = new Map(RIGHTS.map((r) => [r.key, r]));

export function getRight(key: string): RightGuide | undefined {
  return BY_KEY.get(key);
}

export function isRightKey(key: unknown): key is string {
  return typeof key === "string" && BY_KEY.has(key);
}

export type RightStatusValue = (typeof RIGHT_STATUS)[number]["value"];

export const RIGHT_STATUS_VALUES = RIGHT_STATUS.map((s) => s.value) as readonly RightStatusValue[];

export function isRightStatus(v: unknown): v is RightStatusValue {
  return typeof v === "string" && (RIGHT_STATUS_VALUES as readonly string[]).includes(v);
}

/** Direitos agrupados por categoria, na ordem do guia. */
export function rightsByCategory(): { category: (typeof RIGHT_CATEGORIES)[number]; rights: RightGuide[] }[] {
  return RIGHT_CATEGORIES.map((category) => ({
    category,
    rights: RIGHTS.filter((r) => r.category === category.value),
  })).filter((g) => g.rights.length > 0);
}

export type ProgressSummary = {
  total: number;
  /** Em andamento + conseguidos. */
  active: number;
  inProgress: number;
  done: number;
  denied: number;
  pct: number;
};

/**
 * Resumo do acompanhamento ("3 de 15 em andamento/conseguidos"). Ignora
 * chaves que não existem mais no guia e status desconhecidos.
 */
export function summarizeProgress(rows: readonly { rightKey: string; status: string }[]): ProgressSummary {
  const status = new Map<string, string>();
  for (const r of rows) {
    if (isRightKey(r.rightKey) && isRightStatus(r.status)) status.set(r.rightKey, r.status);
  }
  let inProgress = 0;
  let done = 0;
  let denied = 0;
  for (const s of status.values()) {
    if (s === "EM_ANDAMENTO") inProgress++;
    else if (s === "CONCLUIDO") done++;
    else if (s === "NEGADO") denied++;
  }
  const total = RIGHTS.length;
  const active = inProgress + done;
  return { total, active, inProgress, done, denied, pct: total ? Math.round((active / total) * 100) : 0 };
}

/** Frase do progresso: "3 de 15 em andamento ou conseguidos". */
export function progressSentence(s: ProgressSummary): string {
  if (s.active === 0) return `Nenhum dos ${s.total} direitos em andamento ainda`;
  return `${s.active} de ${s.total} em andamento ou conseguidos`;
}
