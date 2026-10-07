/*
 * Artigos curtos do "Aprender": práticos, acolhedores e baseados em
 * consenso (SBP, OMS, CDC, Ministério da Saúde). Não diagnosticam, não
 * indicam remédio e não prometem resultado.
 *
 * Estrutura em blocos (h2, p, ul, tip, cta) — sem HTML cru. A tela
 * converte cada bloco em elemento React. Testado em content.test.ts
 * (tamanho de 600 a 900 palavras, fontes oficiais, links internos).
 */

import { SRC, blocksText, countWords, normalizeSearch, type Block, type Source } from "./types";

export type Article = {
  slug: string;
  emoji: string;
  title: string;
  summary: string;
  blocks: readonly Block[];
  /** Seção "Quando procurar ajuda". */
  seekHelp: readonly string[];
  sources: readonly Source[];
};

export const ARTICLES: readonly Article[] = [
  {
    slug: "primeiros-passos-depois-do-diagnostico",
    emoji: "🌱",
    title: "Primeiros passos depois do diagnóstico",
    summary: "O que fazer nas primeiras semanas, sem pressa e sem culpa: entender o laudo, organizar documentos, montar a equipe e cuidar de você.",
    blocks: [
      {
        type: "p",
        text: "Receber o diagnóstico de autismo de um filho mexe com tudo. Algumas mães sentem alívio, porque finalmente há uma explicação. Outras sentem medo, tristeza ou raiva — e muitas sentem tudo isso no mesmo dia. Todos esses sentimentos são esperados. Você não precisa resolver tudo agora: o cuidado é um caminho, feito um passo de cada vez.",
      },
      {
        type: "p",
        text: "Sua criança continua sendo a mesma de antes do laudo. O diagnóstico não define quem ela é nem tudo o que ela vai conseguir. Ele é uma ferramenta para abrir portas: terapias, apoio na escola e direitos.",
      },
      { type: "h2", text: "1. Entenda o que o diagnóstico diz" },
      {
        type: "p",
        text: "O transtorno do espectro autista (TEA) é uma condição do neurodesenvolvimento. Ele afeta principalmente a comunicação e a interação social, e costuma vir com interesses intensos, comportamentos repetitivos e um jeito diferente de sentir sons, luzes, cheiros e texturas. A palavra “espectro” mostra que cada pessoa autista é única: algumas falam muito, outras pouco ou nada; algumas precisam de pouco apoio, outras de muito.",
      },
      {
        type: "p",
        text: "Pergunte ao médico tudo o que tiver dúvida, inclusive sobre o “nível de suporte” que aparece em alguns laudos. Ele descreve quanto apoio a criança precisa hoje — e isso pode mudar com o tempo.",
      },
      {
        type: "tip",
        text: "Anote as perguntas antes da consulta e leve a lista. É comum esquecer tudo na hora, e não há pergunta boba.",
      },
      { type: "h2", text: "2. Organize os documentos" },
      {
        type: "ul",
        items: [
          "Peça o laudo ou relatório com o diagnóstico e o código CID.",
          "Faça cópias e guarde fotos ou PDFs no celular.",
          "Crie uma pasta, de papel ou digital, com laudos, receitas, relatórios de terapia e exames.",
          "Anote as datas de validade de receitas e documentos.",
        ],
      },
      {
        type: "p",
        text: "Esses papéis serão pedidos muitas vezes: na escola, no plano de saúde, no INSS, para a carteira de identificação (CIPTEA). Ter tudo à mão economiza tempo e viagens.",
      },
      { type: "h2", text: "3. Monte a equipe aos poucos" },
      {
        type: "p",
        text: "O cuidado costuma envolver um médico que acompanha o desenvolvimento (pediatra, neuropediatra ou psiquiatra infantil) e terapias como fonoaudiologia, terapia ocupacional e psicologia. Quem indica as terapias e a frequência é a equipe, de acordo com as necessidades da sua criança.",
      },
      {
        type: "p",
        text: "Pelo SUS, comece pela Unidade Básica de Saúde. Pelo plano de saúde, peça ao médico a prescrição detalhada e solicite a autorização. Não é preciso esperar tudo estar organizado para começar: quanto antes a criança recebe apoio, mais oportunidades ela tem.",
      },
      {
        type: "p",
        text: "Desconfie de promessas de “cura” e de tratamentos caros sem comprovação científica. Antes de começar qualquer coisa nova, converse com a equipe que acompanha a criança.",
      },
      { type: "h2", text: "4. Conheça os direitos" },
      {
        type: "p",
        text: "No Brasil, a pessoa autista é considerada pessoa com deficiência para todos os efeitos legais (Lei nº 12.764/2012). Isso garante, por exemplo, matrícula na escola sem recusa, apoio escolar quando necessário, atendimento prioritário e, para famílias de baixa renda, o BPC. Não precisa pedir tudo de uma vez: escolha o que é mais urgente para a sua família agora.",
      },
      { type: "cta", href: "/direitos", label: "Ver o guia de direitos" },
      { type: "h2", text: "5. Conte para quem convive com a criança" },
      {
        type: "p",
        text: "Avós, babá e escola cuidam melhor quando sabem o que ajuda e o que incomoda. Você decide o que contar e para quem. O cartão de apresentação da criança, no app, resume isso numa página.",
      },
      { type: "h2", text: "6. Cuide de você também" },
      {
        type: "p",
        text: "É comum a mãe deixar de dormir, de comer direito e de ver as amigas. Mas ninguém aguenta muito tempo no limite. Peça ajuda, divida tarefas e procure outras famílias que vivem algo parecido — trocar experiências alivia a solidão. Se a tristeza ou a ansiedade não passam, procure atendimento para você.",
      },
      {
        type: "tip",
        title: "Lembre-se",
        text: "Não existe mãe perfeita. Existe mãe presente, que aprende junto. Você já está fazendo isso.",
      },
    ],
    seekHelp: [
      "Se a criança perder palavras ou habilidades que já tinha, procure o médico logo.",
      "Se as crises ficarem mais fortes, mais frequentes ou perigosas, converse com a equipe.",
      "Se você sentir que não dá conta, tiver tristeza que não passa ou pensar em se machucar, procure a UBS ou ligue para o CVV (188, gratuito, 24 horas).",
      "Se não conseguir atendimento pelo SUS ou pelo plano, veja o guia de direitos e procure a Defensoria Pública.",
    ],
    sources: [SRC.sbp, SRC.oms, SRC.saude, SRC.lei12764],
  },
  {
    slug: "crise-nao-e-birra",
    emoji: "🌩️",
    title: "Crise (meltdown) não é birra: como reconhecer e o que fazer na hora",
    summary: "A diferença entre birra e crise de sobrecarga, os sinais de que ela está chegando e como proteger a criança — e você — na hora.",
    blocks: [
      {
        type: "p",
        text: "Quem convive com uma criança autista conhece a cena: um choro que não para, gritos, o corpo no chão, às vezes mordidas ou batidas. De fora, muita gente chama de birra ou de “falta de limite”. Mas, muitas vezes, o que está acontecendo é outra coisa: uma crise de sobrecarga, também chamada de meltdown.",
      },
      { type: "h2", text: "Qual é a diferença?" },
      {
        type: "p",
        text: "A birra costuma ter um objetivo: conseguir ou evitar alguma coisa. A criança ainda tem algum controle, observa a reação dos adultos e, em geral, para quando consegue o que queria ou percebe que não vai conseguir.",
      },
      {
        type: "p",
        text: "A crise de sobrecarga é diferente. O cérebro recebeu mais do que conseguia processar — barulho, luz, cansaço, fome, uma mudança inesperada, frustração acumulada — e a criança perde o controle. Ela não está escolhendo agir assim e não consegue simplesmente parar. Ganhar o que queria não resolve, e a plateia não importa. Depois, ela costuma ficar exausta.",
      },
      {
        type: "p",
        text: "Na prática, as duas coisas podem se misturar, e toda criança, autista ou não, também faz birra às vezes. O mais importante é olhar o que veio antes e como a criança está: se há sinais de sofrimento e sobrecarga, trate como crise.",
      },
      {
        type: "tip",
        text: "Algumas crianças, em vez de explodir, “desligam”: ficam paradas, caladas, sem responder. Isso também pode ser sobrecarga e merece o mesmo cuidado.",
      },
      { type: "h2", text: "Sinais de que a crise está chegando" },
      {
        type: "ul",
        items: [
          "Tapar os ouvidos ou os olhos, procurar um canto.",
          "Aumento dos movimentos repetitivos (balançar, girar, bater as mãos).",
          "Agitação, correria, choramingo, irritação com tudo.",
          "Repetir a mesma pergunta ou frase muitas vezes.",
          "Recusar qualquer pedido, mesmo os mais simples.",
        ],
      },
      {
        type: "p",
        text: "Quando você percebe esses sinais, ainda dá para agir: diminuir os estímulos, oferecer uma pausa, sair do lugar barulhento, dar água, oferecer o objeto que acalma. Muitas crises são evitadas nesse momento.",
      },
      { type: "h2", text: "Na hora da crise" },
      {
        type: "ul",
        items: [
          "Segurança primeiro: afaste objetos perigosos e tire a criança de perto de escadas, ruas e quinas. Se ela costuma bater a cabeça, proteja com uma almofada.",
          "Diminua os estímulos: menos luz, menos barulho, menos gente olhando. Se puder, vá para um lugar mais calmo.",
          "Fale pouco, com voz baixa e frases curtas: “Estou aqui.” “Você está segura.” Explicações longas e perguntas aumentam a sobrecarga.",
          "Não discuta, não ameace e não castigue. Nesse momento, a criança não consegue aprender nada.",
          "Respeite o espaço: algumas crianças querem um abraço apertado; outras não suportam ser tocadas. Siga o que você já conhece da sua criança.",
          "Evite segurar à força. Só use o corpo para impedir que ela se machuque ou machuque alguém, do jeito mais suave possível.",
          "Respire. A sua calma ajuda a criança a se regular. Se precisar, peça para outro adulto ficar um pouco enquanto você se recompõe.",
        ],
      },
      { type: "h2", text: "Depois que passa" },
      {
        type: "p",
        text: "Deixe a criança descansar. Ofereça água e um lugar tranquilo. Não é hora de sermão. Quando todos estiverem calmos — às vezes só no dia seguinte —, você pode, se fizer sentido para a idade, conversar com palavras simples ou desenhos sobre o que aconteceu.",
      },
      {
        type: "p",
        text: "Depois, anote no diário: o que aconteceu antes, o que a criança fez, quanto tempo durou e o que ajudou. Com alguns registros, padrões aparecem — um horário, um lugar, um tipo de barulho — e a equipe consegue ajudar a montar um plano de prevenção.",
      },
      { type: "cta", href: "/diario/novo?tipo=CRISE", label: "Registrar uma crise no diário" },
      { type: "h2", text: "Prevenir é possível" },
      {
        type: "p",
        text: "Antecipar o que vai acontecer, avisar antes das mudanças, cuidar do sono e da alimentação e ter um “kit calma” (fone abafador, objeto preferido, um lanche conhecido) reduzem muito as crises. Não é possível evitar todas — e tudo bem. Cada crise atravessada com cuidado ensina algo a vocês duas.",
      },
      {
        type: "tip",
        title: "Na rua",
        text: "Se olharem torto, lembre-se: você não precisa explicar nada a ninguém. Se quiser, um cartão com a frase “A criança é autista e está em crise. Precisamos de espaço e calma” ajuda.",
      },
    ],
    seekHelp: [
      "As crises ficaram mais frequentes, mais longas ou mais fortes.",
      "A criança se machuca (bate a cabeça, morde, arranha) ou machuca outras pessoas.",
      "Houve uma mudança brusca de comportamento: às vezes a causa é dor ou desconforto (dente, ouvido, intestino preso, refluxo), e vale uma consulta.",
      "Você não está dando conta ou tem medo de perder o controle. Pedir ajuda é cuidado, não fraqueza.",
      "Em emergência, com risco de ferimento grave, ligue para o SAMU (192).",
    ],
    sources: [SRC.sbp, SRC.cdcAutism, SRC.oms],
  },
  {
    slug: "sobrecarga-sensorial",
    emoji: "🎧",
    title: "Sobrecarga sensorial: sinais e ajustes do ambiente",
    summary: "Por que sons, luzes e texturas podem ser demais para a criança autista, como perceber a sobrecarga e o que mudar em casa e na rua.",
    blocks: [
      {
        type: "p",
        text: "Muitas pessoas autistas sentem o mundo de um jeito diferente. Um barulho que para nós é baixo pode parecer insuportável. Uma etiqueta na roupa pode incomodar como um arranhão. A luz do supermercado pode cansar em poucos minutos. Ao mesmo tempo, a mesma criança pode buscar certas sensações: girar, pular, apertar, cheirar, colocar coisas na boca.",
      },
      {
        type: "p",
        text: "Isso faz parte do autismo e tem nome: diferenças no processamento sensorial. Entender o jeito da sua criança ajuda a evitar sofrimento e muitas crises.",
      },
      { type: "h2", text: "Os sentidos envolvidos" },
      {
        type: "ul",
        items: [
          "Audição: barulhos altos, repentinos ou de fundo (liquidificador, secador, festa, sirene).",
          "Visão: luz forte, luz piscando, ambientes muito coloridos e cheios de coisas.",
          "Tato: roupas, etiquetas, costuras, cabelo molhado, corte de unhas, toques leves.",
          "Olfato e paladar: cheiros fortes, perfumes, texturas e temperaturas da comida.",
          "Movimento e equilíbrio: balanço, giros, altura, pés fora do chão.",
          "Percepção do corpo: algumas crianças buscam pressão forte, abraço apertado, se jogar no sofá.",
        ],
      },
      {
        type: "p",
        text: "Cada criança tem um perfil. Ela pode ser muito sensível a sons e, ao mesmo tempo, buscar movimento o tempo todo. Por isso, observar é o primeiro passo.",
      },
      { type: "h2", text: "Sinais de sobrecarga" },
      {
        type: "ul",
        items: [
          "Tapar os ouvidos ou os olhos.",
          "Ficar irritada, chorosa ou agitada de repente.",
          "Querer fugir do lugar, se esconder ou deitar no chão.",
          "Aumentar os movimentos repetitivos.",
          "Tirar a roupa ou os sapatos.",
          "Parar de responder, como se “desligasse”.",
        ],
      },
      {
        type: "p",
        text: "Esses sinais costumam vir antes de uma crise. Perceber cedo é a melhor forma de ajudar.",
      },
      { type: "h2", text: "Ajustes em casa" },
      {
        type: "ul",
        items: [
          "Crie um cantinho calmo: pouca luz, almofadas, um cobertor e objetos que acalmam. Não é castigo — é um lugar de descanso.",
          "Evite TV ou música ligadas o tempo todo como “som de fundo”.",
          "Prefira luz indireta ou mais fraca à noite.",
          "Corte etiquetas, prefira tecidos macios e roupas sem costuras grossas. Deixe a criança escolher entre opções que ela aceita.",
          "Avise antes de barulhos previsíveis (“vou ligar o liquidificador”) e, se possível, deixe a criança sair do cômodo.",
          "Ofereça oportunidades seguras de movimento — pular, balançar, brincar de empurrar —, se a criança busca isso.",
        ],
      },
      { type: "h2", text: "Ajustes na rua" },
      {
        type: "ul",
        items: [
          "Vá a mercados, shoppings e consultas em horários de menos movimento.",
          "Leve um “kit de saída”: abafador de ruído ou fone, óculos escuros, objeto preferido, água e um lanche conhecido.",
          "Combine antes quanto tempo vão ficar e o que vai acontecer. Uma historinha com figuras ajuda.",
          "Planeje pausas e uma rota de saída. Ir embora mais cedo não é fracasso.",
        ],
      },
      {
        type: "tip",
        text: "Movimentos repetitivos, como balançar as mãos, muitas vezes ajudam a criança a se regular. Se não machucam ninguém, não é preciso impedir.",
      },
      { type: "h2", text: "Na escola" },
      {
        type: "p",
        text: "Conte à escola o que incomoda e o que acalma a sua criança. Pequenos ajustes — sentar longe da porta ou de um ventilador barulhento, usar abafador no recreio, ter um lugar combinado para pausas — ajudam a criança a ficar mais tempo na sala, participando e aprendendo.",
      },
      { type: "h2", text: "Observe e anote" },
      {
        type: "p",
        text: "Durante uma ou duas semanas, anote quando a criança ficou incomodada ou agitada: onde estava, que barulho ou luz havia, se estava com fome ou cansada. Com o tempo, você descobre os gatilhos mais comuns e o que mais ajuda a sua criança a se acalmar.",
      },
      { type: "h2", text: "Quem pode ajudar" },
      {
        type: "p",
        text: "O terapeuta ocupacional pode avaliar o perfil sensorial da criança e orientar adaptações para casa e para a escola. Anote na ficha da criança o que incomoda e o que acalma: essas informações ajudam muito a escola, os avós e a babá.",
      },
      { type: "cta", href: "/crianca", label: "Atualizar a ficha da criança" },
      {
        type: "p",
        text: "Com o tempo e com apoio, muitas crianças aprendem a reconhecer os próprios sinais e a pedir uma pausa. Ensinar uma palavra, um gesto ou uma figura para “preciso parar” é um passo valioso.",
      },
    ],
    seekHelp: [
      "A sensibilidade impede atividades básicas, como tomar banho, cortar o cabelo, vestir roupas ou comer.",
      "A criança se machuca para buscar sensações ou para fugir delas.",
      "As reações ficaram mais fortes de repente — às vezes há dor ou outro problema de saúde por trás (nos ouvidos ou nos dentes, por exemplo).",
      "A criança ainda não fez avaliação da audição e da visão: peça ao pediatra.",
    ],
    sources: [SRC.sbp, SRC.cdcAutism, SRC.oms],
  },
  {
    slug: "rotina-e-transicoes",
    emoji: "🗓️",
    title: "Rotina e transições: antecipar diminui o sofrimento",
    summary: "Por que a previsibilidade acalma, como usar rotinas visuais e o que fazer nas trocas de atividade e nas novidades.",
    blocks: [
      {
        type: "p",
        text: "Imagine passar o dia sem saber o que vem depois, sem relógio e sem conseguir perguntar. Para muitas crianças autistas, o mundo é parecido com isso. Por isso, a rotina não é mania: é uma forma de entender o dia e se sentir segura.",
      },
      {
        type: "p",
        text: "Quando a criança sabe o que vai acontecer, sobra energia para aprender, brincar e se relacionar. Quando tudo é surpresa, a ansiedade cresce — e as crises aparecem com mais facilidade.",
      },
      { type: "h2", text: "Rotina visual" },
      {
        type: "p",
        text: "Muitas crianças autistas entendem melhor o que veem do que o que ouvem. Uma rotina visual mostra os passos do dia ou de uma tarefa com figuras, fotos ou desenhos, na ordem: acordar, ir ao banheiro, tomar café, escovar os dentes, vestir a roupa, ir para a escola.",
      },
      {
        type: "ul",
        items: [
          "Comece pequeno: uma parte do dia, como a manhã ou a hora de dormir.",
          "Use imagens que a criança reconheça — fotos dos objetos da casa funcionam bem.",
          "Deixe a rotina à vista, na altura dos olhos da criança.",
          "Ao terminar cada passo, marque ou retire a figura. Ver o que já foi feito dá sensação de conquista.",
        ],
      },
      { type: "cta", href: "/rotinas", label: "Montar uma rotina visual no app" },
      { type: "h2", text: "Primeiro... depois" },
      {
        type: "p",
        text: "Para tarefas difíceis, o quadro “primeiro/depois” ajuda muito: primeiro o banho, depois o desenho preferido. A criança vê que a parte difícil tem fim e que algo bom vem em seguida.",
      },
      { type: "h2", text: "Transições: trocar de atividade" },
      {
        type: "p",
        text: "Parar uma atividade de que gosta para começar outra é um dos momentos mais difíceis do dia. Algumas estratégias ajudam:",
      },
      {
        type: "ul",
        items: [
          "Avise antes: “Faltam 5 minutos para desligar a TV.” Depois: “Falta 1 minuto.”",
          "Use um timer visual (ampulheta ou o relógio do celular) para mostrar o tempo passando.",
          "Mostre a figura da próxima atividade enquanto fala.",
          "Ofereça um objeto de transição, como levar o brinquedo até a mesa do jantar.",
          "Mantenha a mesma ordem e as mesmas palavras sempre que possível.",
          "Elogie quando a troca der certo, mesmo que tenha sido difícil.",
        ],
      },
      { type: "h2", text: "Fins de semana e férias" },
      {
        type: "p",
        text: "Nas férias, nos feriados e nos fins de semana, a rotina costuma mudar. Monte uma rotina visual também para esses dias, mesmo que mais leve: horários parecidos para acordar, comer e dormir já dão segurança. Para crianças maiores, um calendário visual da semana ajuda a saber em que dias tem escola, terapia ou visita aos avós. Avise com antecedência quando a escola vai voltar e risque os dias que faltam.",
      },
      { type: "h2", text: "Novidades e mudanças" },
      {
        type: "p",
        text: "Consultas, viagens, escola nova, festas, uma visita inesperada: tudo o que foge do comum pode assustar. Uma história social ajuda a antecipar. É uma historinha curta, com frases simples e imagens, que conta o que vai acontecer e o que a criança pode fazer: “Amanhã vamos ao dentista. Vou sentar na cadeira. O dentista vai olhar meus dentes. Depois vamos para casa.”",
      },
      {
        type: "p",
        text: "Leia a história alguns dias antes e de novo no dia. Se puder, mostre fotos do lugar e das pessoas que a criança vai encontrar.",
      },
      {
        type: "tip",
        text: "Quando uma mudança acontece sem aviso — a terapia cancelada, a rua fechada —, diga o que mudou e mostre o novo plano: “Mudou. Hoje não tem terapia. Agora vamos para casa.” Mesmo de última hora, saber o que vem depois ajuda.",
      },
      { type: "h2", text: "E a flexibilidade?" },
      {
        type: "p",
        text: "Rotina não quer dizer que nada pode mudar. Com a segurança da previsibilidade, dá para treinar pequenas mudanças de propósito, sempre com aviso: trocar o caminho, mudar a ordem de duas atividades, incluir uma figura de “surpresa” na rotina visual. Aos poucos, a criança aprende que mudanças acontecem e que ela consegue lidar com elas.",
      },
      {
        type: "p",
        text: "Em casa, combinar a rotina com todos os adultos faz diferença: quando cada pessoa faz de um jeito, a criança perde a referência. Mostre a rotina para avós, babá e escola.",
      },
    ],
    seekHelp: [
      "Mudanças pequenas provocam crises intensas com frequência.",
      "Os rituais estão tomando muito tempo do dia ou impedindo atividades importantes, como sair de casa, comer ou dormir.",
      "A criança continua muito ansiosa mesmo com a rotina organizada.",
      "Converse com a equipe (psicologia, terapia ocupacional) sobre estratégias pensadas para a sua criança.",
    ],
    sources: [SRC.sbp, SRC.cdcAutism, SRC.oms],
  },
  {
    slug: "sono-habitos-que-ajudam",
    emoji: "🌙",
    title: "Sono: hábitos que ajudam",
    summary: "Dificuldade para dormir e despertares à noite são comuns no autismo. Veja hábitos que ajudam — e quando conversar com o médico.",
    blocks: [
      {
        type: "p",
        text: "Dificuldade para pegar no sono, acordar muitas vezes durante a noite ou acordar muito cedo são queixas frequentes de famílias de crianças autistas. Noites ruins deixam todo mundo mais cansado e irritado — a criança e quem cuida dela. A boa notícia é que mudanças de hábito costumam ajudar bastante.",
      },
      { type: "h2", text: "Horários regulares" },
      {
        type: "p",
        text: "O corpo gosta de previsibilidade. Procure manter os mesmos horários para dormir e acordar todos os dias, inclusive nos fins de semana, com pouca variação. Deixe a criança pegar luz do dia pela manhã e incentive brincadeiras com movimento durante o dia. Cochilos muito longos ou no fim da tarde podem atrapalhar a noite — converse com o pediatra sobre o que é esperado para a idade.",
      },
      { type: "h2", text: "Uma rotina curta antes de dormir" },
      {
        type: "p",
        text: "Uma sequência calma e sempre igual avisa o corpo de que a hora de dormir está chegando. Por exemplo: banho, pijama, escovar os dentes, uma história, apagar a luz. De 20 a 30 minutos costuma bastar. Uma rotina visual com figuras ajuda a criança a saber o que vem depois.",
      },
      { type: "cta", href: "/rotinas", label: "Montar a rotina da noite" },
      { type: "h2", text: "O quarto" },
      {
        type: "ul",
        items: [
          "Escuro: cortina grossa ou blecaute ajudam, principalmente no verão. Se a criança tem medo, uma luz bem fraca e amarelada pode ficar acesa.",
          "Silencioso: se a casa é barulhenta, um som contínuo e baixo, como o de um ventilador, pode abafar os ruídos.",
          "Temperatura agradável e roupa de cama confortável, sem texturas que incomodem.",
          "Cama é lugar de dormir: evite usar a cama para castigos ou para longas horas de tela.",
        ],
      },
      { type: "h2", text: "Sensações que ajudam ou atrapalham" },
      {
        type: "p",
        text: "Algumas crianças dormem melhor com um pijama sem etiquetas, um lençol de tecido mais liso ou um bichinho preferido na cama (para crianças com mais de 1 ano). Outras se incomodam com qualquer coberta ou com o barulho do ventilador. Observe o que a sua criança busca e o que evita durante o dia: o perfil sensorial também aparece na hora de dormir. A terapeuta ocupacional pode ajudar a pensar em ajustes.",
      },
      { type: "h2", text: "Telas e alimentação" },
      {
        type: "p",
        text: "A luz e o estímulo das telas atrapalham o sono. A Sociedade Brasileira de Pediatria recomenda desligar as telas uma a duas horas antes de dormir. Troque por atividades calmas, como desenhar, montar quebra-cabeças ou ouvir uma música tranquila.",
      },
      {
        type: "p",
        text: "Evite bebidas com cafeína (refrigerantes de cola, chá preto, chá-mate) à tarde e à noite. Uma refeição muito pesada perto da hora de deitar pode atrapalhar; fome, por outro lado, também acorda.",
      },
      { type: "h2", text: "Quando a criança acorda à noite" },
      {
        type: "p",
        text: "Responda com calma, pouca luz e poucas palavras. Evite acender todas as luzes, ligar a TV ou começar brincadeiras. Leve a criança de volta para a cama do mesmo jeito todas as vezes. Mudanças de hábito levam algumas semanas para fazer efeito: a constância é o que mais ajuda.",
      },
      { type: "h2", text: "E a melatonina?" },
      {
        type: "p",
        text: "Muitas famílias ouvem falar de melatonina ou de outros produtos para dormir. Melatonina e qualquer remédio para o sono só devem ser usados com orientação médica, mesmo os vendidos sem receita. O médico avalia se há indicação, qual a dose e por quanto tempo — e se existe outra causa para o sono ruim.",
      },
      {
        type: "tip",
        text: "Registre o sono no diário do app por duas semanas antes da consulta. Os horários de dormir e de acordar e os despertares mostram ao médico o que está acontecendo de verdade.",
      },
      { type: "cta", href: "/diario/novo?tipo=SONO", label: "Registrar o sono" },
      {
        type: "p",
        text: "E lembre-se do seu descanso. Se vocês são dois adultos em casa, revezem as noites. Uma noite inteira de sono, de vez em quando, já faz diferença na paciência do dia seguinte.",
      },
    ],
    seekHelp: [
      "A criança ronca alto, faz pausas na respiração ou respira pela boca enquanto dorme.",
      "O sono continua ruim mesmo depois de algumas semanas de hábitos organizados.",
      "Há sinais de dor ou desconforto à noite (refluxo, intestino preso, coceira, dor de ouvido).",
      "A criança tem muito sono durante o dia, mais irritação ou piora do comportamento por causa das noites ruins.",
      "Você está exausta: o seu sono também importa. Converse com a equipe sobre formas de dividir as noites.",
    ],
    sources: [SRC.sbp, SRC.cdcAutism, SRC.oms],
  },
  {
    slug: "seletividade-alimentar",
    emoji: "🍎",
    title: "Seletividade alimentar: passos pequenos e sem pressão",
    summary: "Por que muitas crianças autistas comem poucos alimentos e como ampliar o cardápio aos poucos, sem brigas na mesa.",
    blocks: [
      {
        type: "p",
        text: "“Ele só come arroz branco e um tipo de biscoito.” “Ela não aceita nada que tenha pedacinhos.” Se você já disse algo assim, não está sozinha. A seletividade alimentar é muito comum em crianças autistas e costuma trazer preocupação e muitas brigas na hora das refeições.",
      },
      { type: "h2", text: "Por que acontece" },
      {
        type: "ul",
        items: [
          "Sensações: textura, cheiro, cor, temperatura ou até o barulho da comida na boca podem incomodar muito.",
          "Previsibilidade: um alimento conhecido é seguro; um novo é uma surpresa.",
          "Rigidez: a criança pode querer o alimento sempre do mesmo jeito, da mesma marca ou na mesma ordem.",
          "Mastigação e deglutição: algumas crianças têm dificuldade com certos movimentos da boca.",
          "Desconfortos de saúde, como refluxo ou intestino preso, podem tirar a vontade de comer.",
          "Experiências ruins: engasgos, ânsia ou refeições forçadas deixam lembranças difíceis.",
        ],
      },
      { type: "h2", text: "O que não ajuda" },
      {
        type: "p",
        text: "Forçar, insistir com chantagem, esconder alimentos dentro de outros ou castigar costuma piorar. A refeição vira um momento de tensão, e a criança passa a recusar ainda mais. Fazer muita festa ou dar prêmios pelo que ela comeu também pode aumentar a pressão.",
      },
      {
        type: "p",
        text: "Muitas famílias ouvem que “é só deixar com fome que ela come”. Para muitas crianças autistas, isso não funciona e pode piorar a relação com a comida. Seletividade alimentar não é falta de educação nem manha — e não é culpa de quem cuida.",
      },
      { type: "h2", text: "Passos pequenos que ajudam" },
      {
        type: "ul",
        items: [
          "Tenha sempre no prato pelo menos um alimento que a criança aceita. Ela precisa saber que não vai passar fome.",
          "Ofereça o alimento novo em quantidade bem pequena, ao lado — e não misturado — do que ela já come.",
          "Sirva porções pequenas: um prato muito cheio pode assustar. Ela sempre pode pedir mais.",
          "Aceite as etapas: tolerar o alimento no prato, tocar, cheirar, lamber, morder e cuspir. Tudo isso é progresso.",
          "Repita sem pressionar. Muitas vezes é preciso oferecer o mesmo alimento várias vezes, ao longo de semanas, até a criança aceitar provar.",
          "Faça pequenas mudanças a partir do que ela já come: outra marca do mesmo biscoito, outro formato do mesmo macarrão, a batata cozida antes de virar purê.",
          "Coma junto e mostre que você gosta, sem pedir que ela faça o mesmo.",
          "Envolva a criança fora da mesa: lavar as frutas, mexer a massa, montar o próprio prato, ir à feira.",
          "Mantenha horários regulares para refeições e lanches e evite beliscar o dia todo.",
        ],
      },
      {
        type: "tip",
        text: "Comemore por dentro. Para muitas crianças, atenção demais na hora em que provam algo novo vira mais uma pressão.",
      },
      { type: "h2", text: "Um ambiente mais tranquilo" },
      {
        type: "p",
        text: "Refeições com menos barulho, TV desligada e tempo sem pressa ajudam. Se a criança não aguenta ficar muito tempo sentada, combine um tempo curto e aumente aos poucos. Pratos com divisórias ajudam quem não gosta que os alimentos se toquem. Talheres, copos e pratos de sempre também trazem segurança.",
      },
      { type: "h2", text: "Registre o caminho" },
      {
        type: "p",
        text: "Anote no app os alimentos aceitos, os que estão em teste e os recusados. Ver a lista crescer — mesmo devagar — encoraja. E a lista ajuda muito o pediatra, a nutricionista e a fonoaudióloga a entender o que está acontecendo. Nas consultas de rotina, o pediatra acompanha o peso e a altura e avalia se é preciso algum cuidado a mais.",
      },
      { type: "cta", href: "/diario/alimentos", label: "Abrir a lista de alimentos" },
      {
        type: "p",
        text: "Tenha paciência com você também. Ampliar o cardápio é um trabalho de meses, com idas e vindas. Dias em que a criança só come os alimentos seguros fazem parte do caminho.",
      },
    ],
    seekHelp: [
      "A criança perde peso, não ganha peso ou não cresce como esperado.",
      "Aceita pouquíssimos alimentos ou deixou de aceitar alimentos que comia.",
      "Engasga, tosse, vomita ou tem ânsia com frequência ao comer.",
      "Tem intestino preso, dor de barriga ou outros sintomas frequentes.",
      "As refeições se tornaram muito sofridas para a criança ou para a família.",
      "Peça avaliação ao pediatra; nutricionista, fonoaudiólogo e terapeuta ocupacional podem ajudar. Não comece suplementos nem dietas restritivas sem orientação.",
    ],
    sources: [SRC.sbp, SRC.cdcAutism, SRC.oms],
  },
  {
    slug: "comunicacao-fala-gestos-caa",
    emoji: "💬",
    title: "Comunicação: fala, gestos e comunicação alternativa (CAA)",
    summary: "Comunicar é muito mais do que falar. Veja como apoiar a comunicação da criança e o que é a comunicação alternativa.",
    blocks: [
      {
        type: "p",
        text: "Comunicar é trocar com o outro: pedir, recusar, mostrar, comentar, chamar atenção. A fala é só um dos caminhos. Olhar, apontar, puxar a mão de alguém, gestos, sons, figuras e até o comportamento são formas de comunicação.",
      },
      {
        type: "p",
        text: "Algumas crianças autistas falam muito, outras falam poucas palavras e outras não falam. Há crianças que repetem frases de desenhos ou o que acabaram de ouvir (ecolalia) — e isso, muitas vezes, já é uma tentativa de se comunicar. Cada caminho merece ser respeitado e apoiado.",
      },
      { type: "h2", text: "No dia a dia" },
      {
        type: "ul",
        items: [
          "Fique na altura da criança e entre na brincadeira dela. Interesse compartilhado abre a porta para a comunicação.",
          "Fale com frases curtas e claras, só um pouco além do que ela consegue dizer. Se ela diz “água”, você pode dizer “quer água”.",
          "Espere. Depois de perguntar ou oferecer algo, conte até dez em silêncio. Muitas crianças precisam de mais tempo para responder.",
          "Ofereça escolhas, mostrando as opções: “Quer o carro ou a bola?”",
          "Narre o que está acontecendo: “Você está empilhando. Caiu!”",
          "Valorize toda tentativa — um olhar, um gesto, um som — respondendo a ela.",
          "Use gestos e imagens junto com a fala.",
          "Faça menos perguntas de teste (“que cor é essa?”) e mais comentários e brincadeiras compartilhadas.",
          "Cante músicas conhecidas com pausas para a criança completar, se ela gostar.",
        ],
      },
      { type: "h2", text: "O que é CAA?" },
      {
        type: "p",
        text: "Comunicação aumentativa e alternativa (CAA) é o nome dado aos recursos que ajudam a pessoa a se comunicar além da fala ou no lugar dela. Alguns exemplos:",
      },
      {
        type: "ul",
        items: [
          "Figuras e pranchas de comunicação, com imagens de comidas, brinquedos, pessoas e sentimentos.",
          "Sistemas de troca de figuras, em que a criança entrega uma imagem para pedir algo.",
          "Aplicativos em tablet ou celular que falam a palavra quando a criança toca na figura.",
          "Gestos e sinais combinados com a família.",
        ],
      },
      {
        type: "p",
        text: "A CAA dá à criança um jeito de ser entendida agora, o que diminui a frustração e as crises. E ela ensina algo importante: comunicar funciona.",
      },
      {
        type: "p",
        text: "Pelo SUS ou pelo plano de saúde, a avaliação da comunicação é feita pelo fonoaudiólogo. Enquanto vocês aguardam, pranchas simples podem ser feitas em casa, com fotos impressas dos objetos e das pessoas do dia a dia.",
      },
      { type: "h2", text: "CAA atrapalha a fala?" },
      {
        type: "p",
        text: "Essa é uma dúvida muito comum, e a resposta das pesquisas é não. Usar comunicação alternativa não impede a criança de falar. Em muitos casos, ajuda: a criança percebe o valor da comunicação e passa a tentar mais, inclusive com palavras.",
      },
      {
        type: "tip",
        text: "Quem avalia e indica o recurso de CAA mais adequado é o fonoaudiólogo, junto com a família e a escola. O recurso funciona melhor quando está disponível em todos os lugares: em casa, na escola e na terapia.",
      },
      { type: "h2", text: "Ecolalia e frases prontas" },
      {
        type: "p",
        text: "Repetir falas de desenhos ou de outras pessoas pode ter muitas funções: acalmar, pedir, comentar, participar. Em vez de pedir que a criança pare, tente entender o que ela quer dizer naquele momento. A fonoaudióloga pode ajudar a transformar essas falas em comunicação com mais funções.",
      },
      { type: "h2", text: "Comunicação também é entender" },
      {
        type: "p",
        text: "Muitas crianças entendem melhor o que veem do que o que ouvem. Mostrar a figura do banho enquanto diz “hora do banho” ajuda a criança a compreender e a se preparar. Rotinas visuais também são uma forma de comunicação.",
      },
      { type: "cta", href: "/rotinas", label: "Ver as rotinas visuais" },
      {
        type: "p",
        text: "Conte na ficha da criança como ela se comunica e o que funciona com ela. Assim, a escola, a babá e os avós usam o mesmo jeito — e a criança é entendida por mais gente.",
      },
    ],
    seekHelp: [
      "A criança não fala nenhuma palavra por volta dos 16 a 18 meses ou não junta duas palavras até os 24 meses.",
      "Perdeu palavras ou gestos que já usava: procure o pediatra logo.",
      "Há muita frustração por não conseguir se comunicar (crises frequentes, autoagressão).",
      "A criança ainda não fez avaliação da audição: peça ao pediatra.",
      "Peça avaliação com fonoaudiólogo — pelo SUS, a partir da UBS, ou pelo plano de saúde.",
    ],
    sources: [SRC.sbp, SRC.cdcActEarly, SRC.cdcAutism, SRC.oms],
  },
  {
    slug: "escola-e-inclusao",
    emoji: "🏫",
    title: "Escola e inclusão: como conversar com a escola",
    summary: "Como preparar a entrada na escola, conduzir reuniões, pedir apoio e registrar combinados — com parceria e com os direitos em mente.",
    blocks: [
      {
        type: "p",
        text: "A escola é lugar de aprender, mas também de conviver, fazer amigos e ganhar autonomia. Para a criança autista, uma boa parceria entre família e escola faz toda a diferença. Você conhece a sua criança como ninguém; a escola conhece o jeito de ensinar. Juntas, podem construir o caminho.",
      },
      { type: "h2", text: "Antes de começar" },
      {
        type: "ul",
        items: [
          "Peça para visitar a escola com a criança em um horário calmo. Fotografe a sala, o banheiro e o pátio para montar uma história sobre a escola nova.",
          "Converse com a coordenação e com a professora antes do primeiro dia.",
          "Entregue uma carta de apresentação: como a criança se comunica, do que gosta, o que ajuda e o que incomoda.",
          "Conte sobre a rotina visual e as palavras usadas em casa, para que todos falem a mesma língua com a criança. Se ela usa comunicação alternativa, peça que o recurso fique disponível na sala e no recreio.",
          "Se for preciso, combine uma adaptação gradual — começando com menos tempo e aumentando aos poucos, com um plano claro para chegar ao horário completo.",
        ],
      },
      { type: "cta", href: "/direitos/modelos/carta-apresentacao-escola", label: "Gerar a carta de apresentação" },
      { type: "h2", text: "Nas reuniões" },
      {
        type: "ul",
        items: [
          "Leve uma lista curta do que quer conversar. Comece pelo que está indo bem.",
          "Leve relatórios das terapias. Se possível, proponha uma conversa entre a escola e a equipe que acompanha a criança.",
          "Pergunte sobre o plano da criança (PEI ou o nome usado na rede), o atendimento educacional especializado (AEE) e, se houver necessidade, o profissional de apoio.",
          "Combine metas possíveis e como elas serão acompanhadas.",
          "No fim, resuma o que foi combinado e envie por escrito, num e-mail ou mensagem: “Conforme conversamos hoje, ficou combinado que...”",
        ],
      },
      {
        type: "tip",
        text: "Registrar por escrito não é desconfiança: evita mal-entendidos e ajuda quando muda a professora ou a coordenação.",
      },
      { type: "h2", text: "No dia a dia" },
      {
        type: "p",
        text: "Combine um canal de comunicação: agenda, bilhete ou mensagem. Pergunte como foi o dia e conte o que aconteceu em casa — uma noite mal dormida, uma mudança na rotina. Peça para ser avisada com antecedência sobre passeios, festas, provas e trocas de professora: assim você consegue preparar a criança.",
      },
      { type: "h2", text: "Quando surgem problemas" },
      {
        type: "p",
        text: "Crises na escola, dificuldades com colegas ou pedidos frequentes para buscar a criança mais cedo merecem uma reunião. Pergunte o que aconteceu antes das crises e o que foi feito. Proponha estratégias que funcionam em casa. Se a escola sugerir reduzir o horário da criança, peça um plano por escrito, com objetivo e prazo: a criança tem o direito de estar na escola como as outras.",
      },
      {
        type: "p",
        text: "Em situações de bullying ou exclusão, converse com a direção e registre tudo. A escola tem a responsabilidade de proteger todos os alunos.",
      },
      {
        type: "p",
        text: "Se o diálogo não avançar, faça os pedidos por escrito, guarde os protocolos e procure a Secretaria de Educação. O app tem modelos prontos para pedir o plano individualizado e o profissional de apoio.",
      },
      { type: "cta", href: "/direitos/modelos/escola-pei-apoio", label: "Ver o modelo de pedido à escola" },
      { type: "h2", text: "Os direitos, em resumo" },
      {
        type: "ul",
        items: [
          "Nenhuma escola, pública ou particular, pode recusar a matrícula por causa do autismo.",
          "Escola particular não pode cobrar valores adicionais pelas adaptações nem pelo profissional de apoio.",
          "Quando houver necessidade comprovada, a criança tem direito a profissional de apoio.",
          "A criança tem direito a adaptações razoáveis e ao atendimento educacional especializado.",
        ],
      },
      { type: "cta", href: "/direitos", label: "Ver o guia de direitos" },
      {
        type: "p",
        text: "Celebre as conquistas com a escola também. Contar à professora que a criança falou do colega em casa, ou que pediu para ir à aula, fortalece a parceria e mostra que o trabalho dela faz diferença.",
      },
    ],
    seekHelp: [
      "A criança está sofrendo para ir à escola: chora todos os dias, tem dor de barriga, não consegue dormir.",
      "Há crises frequentes na escola ou sinais de que ela está sendo excluída ou maltratada.",
      "A escola recusa a matrícula, cobra valores extras ou não responde aos pedidos por escrito: procure a Secretaria de Educação, o Ministério Público ou a Defensoria Pública.",
      "Converse com a equipe de saúde sobre estratégias e relatórios que possam ajudar a escola.",
    ],
    sources: [SRC.lei12764, SRC.lei13146, SRC.mec, SRC.sbp],
  },
  {
    slug: "cuidar-de-quem-cuida",
    emoji: "💛",
    title: "Cuidar de quem cuida",
    summary: "A sobrecarga de quem cuida é real. Pequenos cuidados, rede de apoio e ajuda profissional fazem diferença — para você e para a sua criança.",
    blocks: [
      {
        type: "p",
        text: "Terapias, consultas, escola, crises, noites mal dormidas, papéis do plano de saúde, olhares na rua. Cuidar de uma criança autista é uma tarefa enorme, e muitas vezes ela fica quase toda nas costas da mãe. Cansaço, irritação, culpa e solidão são sentimentos comuns. Eles não querem dizer que você está fazendo algo errado. Querem dizer que você também precisa de cuidado.",
      },
      { type: "h2", text: "Sinais de que você está no limite" },
      {
        type: "ul",
        items: [
          "Cansaço que não passa, mesmo depois de dormir.",
          "Irritação com tudo, choro fácil, sensação de estar sempre em alerta.",
          "Dificuldade para dormir ou vontade de dormir o tempo todo.",
          "Perda de interesse por coisas de que você gostava.",
          "Dores no corpo, dor de cabeça ou problemas de estômago frequentes.",
          "Sensação de que ninguém entende ou de que você está sozinha.",
        ],
      },
      {
        type: "p",
        text: "Se você se reconheceu em vários desses pontos, não espere chegar ao fundo do poço para pedir ajuda.",
      },
      { type: "h2", text: "Pequenos cuidados que contam" },
      {
        type: "ul",
        items: [
          "Pausas curtas: dez minutos para tomar um café quente, respirar fundo, tomar banho sem pressa. Pausas pequenas e frequentes também recarregam.",
          "O seu corpo: beba água, coma nos horários, mantenha as suas consultas de rotina. Você também tem exames e vacinas para fazer.",
          "Movimento: uma caminhada curta ou cinco minutos de alongamento ajudam a soltar a tensão do corpo.",
          "O seu sono: se a criança acorda à noite, combine revezamento com outro adulto, mesmo que seja em algumas noites da semana.",
          "Algo só seu: uma música, uma caminhada, uma conversa com uma amiga, uma série. Não é luxo, é manutenção.",
          "Menos cobrança: a casa não precisa estar perfeita. Escolha o que é essencial hoje.",
        ],
      },
      { type: "h2", text: "Sem culpa por sentir" },
      {
        type: "p",
        text: "Sentir raiva, cansaço ou vontade de sumir por um tempo não faz de você uma mãe ruim. Esses sentimentos aparecem quando a carga é grande demais. Falar sobre eles com alguém de confiança, com um grupo de mães ou com um profissional ajuda a aliviar o peso — e a perceber que você não está sozinha.",
      },
      { type: "h2", text: "Peça ajuda de forma concreta" },
      {
        type: "p",
        text: "As pessoas costumam dizer “se precisar, me avisa”. Transforme isso em pedidos concretos: “Você pode ficar com ele na quinta, das 14h às 16h?” “Pode buscar os remédios na farmácia?” Mostre o cartão de apresentação da criança e o que a acalma — isso dá segurança para quem vai ajudar. No app, você pode convidar pessoas da família para acompanhar a agenda e o diário.",
      },
      { type: "h2", text: "Rede de apoio" },
      {
        type: "p",
        text: "Conversar com outras mães que vivem o mesmo alivia a solidão e traz ideias práticas. Procure grupos de apoio em associações, no CAPSi, no CER ou na escola. O CRAS também orienta sobre serviços e benefícios para a família.",
      },
      { type: "h2", text: "Ajuda profissional" },
      {
        type: "p",
        text: "Cuidar da sua saúde mental faz parte do cuidado da sua criança. Na UBS, você pode contar como está e ser encaminhada para atendimento. Psicoterapia, grupos terapêuticos e acompanhamento médico existem pelo SUS e pelos planos de saúde. As clínicas-escola de universidades também costumam oferecer atendimento psicológico gratuito ou de baixo custo.",
      },
      {
        type: "tip",
        text: "Culpa é companheira frequente de quem cuida. Você não precisa ser perfeita; precisa estar bem o suficiente. E estar bem inclui descansar.",
      },
      { type: "cta", href: "/cuidar", label: "Fazer um check-in de como você está" },
      {
        type: "p",
        text: "Cuidar de si não é tirar algo da criança. Uma mãe descansada tem mais paciência, percebe mais os sinais e aproveita melhor os bons momentos. Você merece cuidado por quem você é — não só pelo que você faz.",
      },
    ],
    seekHelp: [
      "Tristeza, desânimo ou falta de vontade que duram mais de duas semanas.",
      "Ansiedade que atrapalha o sono, a alimentação ou o dia a dia.",
      "Uso maior de álcool, cigarro ou remédios para aguentar.",
      "Pensamentos de que seria melhor desaparecer ou de se machucar: procure ajuda agora. Ligue para o CVV (188, gratuito, 24 horas) ou, em emergência, para o SAMU (192).",
      "Medo de perder o controle com a criança. Pedir ajuda é proteger vocês duas.",
    ],
    sources: [SRC.saude, SRC.oms, SRC.mds],
  },
  {
    slug: "irmaos-e-familia",
    emoji: "👨‍👩‍👧",
    title: "Irmãos e família",
    summary: "Como conversar com os irmãos, dar atenção a cada filho e envolver avós e parentes no cuidado — sem sobrecarregar ninguém.",
    blocks: [
      {
        type: "p",
        text: "O autismo de uma criança mexe com a família inteira. A rotina muda, a atenção se divide, os planos mudam. Os irmãos, os avós e o casal também sentem. Cuidar dessas relações protege todo mundo — inclusive a criança autista, que cresce rodeada de afeto.",
      },
      { type: "h2", text: "Os irmãos" },
      {
        type: "p",
        text: "Irmãos de crianças autistas podem sentir muitas coisas ao mesmo tempo: amor, orgulho, ciúme, vergonha, raiva, preocupação e até culpa por sentir raiva. Todos esses sentimentos são normais. O que ajuda é ter espaço para falar sobre eles sem ser julgado.",
      },
      {
        type: "ul",
        items: [
          "Explique o autismo com palavras simples, de acordo com a idade: “O cérebro do seu irmão funciona de um jeito diferente. Barulho incomoda muito, e ele ainda está aprendendo a falar.”",
          "Responda às perguntas com honestidade. Livros infantis sobre autismo podem ajudar.",
          "Reserve um tempo só com cada filho, mesmo que curto: um passeio, um jogo, uma conversa antes de dormir.",
          "Evite transformar o irmão em “cuidador mirim”. Ajudar pode ser bom, mas não é responsabilidade dele.",
          "Proteja as coisas dele: um lugar para guardar brinquedos especiais, um momento para fazer a lição em paz.",
          "Ensine brincadeiras que funcionem para os dois: blocos, bola, música, pega-pega.",
          "Prepare o irmão para responder a perguntas dos amigos, se ele quiser.",
          "Conte para ele quando o irmão autista aprende algo novo e comemorem juntos.",
        ],
      },
      {
        type: "tip",
        text: "Valorize o irmão pelo que ele é, não só por ser compreensivo. Ele também precisa de colo, de elogio e de alguém que pergunte como foi o dia dele.",
      },
      { type: "h2", text: "Avós, tios e parentes" },
      {
        type: "p",
        text: "Parentes podem ser uma grande rede de apoio — ou fonte de cobranças e palpites. Compartilhar informação ajuda: conte o que é o autismo, mostre o cartão de apresentação da criança, explique o que acalma e o que incomoda. Se alguém insiste em “é falta de limite” ou “isso passa”, você pode colocar limites com firmeza e gentileza: “Estamos seguindo a orientação da equipe que acompanha a criança.”",
      },
      {
        type: "p",
        text: "Festas e encontros podem ser cansativos para a criança. Combine com a família um lugar mais calmo para pausas, avise que talvez vocês saiam mais cedo e leve o kit que ajuda. Chegar antes de todos, quando a casa ainda está calma, também funciona.",
      },
      {
        type: "p",
        text: "Se os avós ou outros parentes vão ficar com a criança, combine o essencial por escrito: horários, o que acalma, o que evitar, os remédios prescritos e os telefones da equipe. O cartão de apresentação do app ajuda nisso.",
      },
      { type: "cta", href: "/crianca/cartao", label: "Abrir o cartão de apresentação" },
      { type: "h2", text: "O casal e quem divide o cuidado" },
      {
        type: "p",
        text: "Quando duas pessoas dividem o cuidado, combinar regras parecidas dá segurança para a criança. Conversem sobre como dividir as tarefas — consultas, noites, papéis, escola — e revejam a divisão de tempos em tempos. Diferenças no jeito de lidar com o diagnóstico são comuns: cada pessoa tem o seu tempo. Reservem algum momento para vocês, mesmo que seja uma conversa sem falar de terapia. Se as conversas viram brigas frequentes, o apoio de um psicólogo pode fazer bem ao casal.",
      },
      { type: "h2", text: "Família que se organiza junto" },
      {
        type: "p",
        text: "Ter as informações num lugar só facilita para todo mundo. No app, você pode convidar familiares para ver a agenda e o diário — e escolher quem só visualiza e quem também pode registrar.",
      },
      { type: "cta", href: "/familia", label: "Convidar pessoas da família" },
      {
        type: "p",
        text: "Cada família encontra o seu jeito. Não existe fórmula certa, e o que funciona hoje pode mudar amanhã. O importante é que cada pessoa da casa se sinta vista e tenha com quem conversar.",
      },
    ],
    seekHelp: [
      "O irmão mostra sinais de sofrimento: fica isolado, muda de comportamento, cai o rendimento na escola ou se queixa de dores frequentes.",
      "Os conflitos em casa estão frequentes e intensos.",
      "Há qualquer forma de violência em casa: procure o CREAS ou o Conselho Tutelar, ou ligue para o Disque 100 (Direitos Humanos).",
      "O pediatra e o psicólogo podem orientar a família; grupos de irmãos e de famílias também ajudam.",
    ],
    sources: [SRC.sbp, SRC.oms, SRC.cdcAutism, SRC.mds],
  },
];

const BY_SLUG = new Map(ARTICLES.map((a) => [a.slug, a]));

export function getArticle(slug: string): Article | undefined {
  return BY_SLUG.get(slug);
}

/** Palavras do artigo (texto + "Quando procurar ajuda"). */
export function articleWordCount(a: Article): number {
  return countWords(`${blocksText(a.blocks)} ${a.seekHelp.join(" ")}`);
}

/** Minutos de leitura (~180 palavras por minuto, mínimo 1). */
export function readingMinutes(a: Article): number {
  return Math.max(1, Math.round(articleWordCount(a) / 180));
}

/** Busca simples por título, sem diferenciar acentos e maiúsculas. */
export function searchArticles(query: string | null | undefined): Article[] {
  const q = normalizeSearch(query ?? "");
  if (!q) return [...ARTICLES];
  const terms = q.split(" ").filter(Boolean);
  return ARTICLES.filter((a) => {
    const title = normalizeSearch(a.title);
    return terms.every((t) => title.includes(t));
  });
}

/** Outros artigos para sugerir no fim da leitura (os próximos da lista, em ciclo). */
export function otherArticles(slug: string, count = 3): Article[] {
  const i = ARTICLES.findIndex((a) => a.slug === slug);
  if (i < 0) return ARTICLES.slice(0, count);
  const out: Article[] = [];
  for (let k = 1; out.length < Math.min(count, ARTICLES.length - 1); k++) {
    out.push(ARTICLES[(i + k) % ARTICLES.length]);
  }
  return out;
}
