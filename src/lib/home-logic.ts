/*
 * Tela inicial (painel do dia) e menu "Mais": regras puras, sem banco e sem
 * criptografia. Testadas em home.test.ts. Podem ser usadas em qualquer
 * componente. As consultas ficam em home.ts (server-only).
 */

import { formatWeekdayLong, localHour } from "./dates";
import { docStatus, needsAttention } from "./documents";

/* ───────────── Saudação e período do dia ───────────── */

export type Greeting = "Bom dia" | "Boa tarde" | "Boa noite";

/** Saudação pelo horário de Brasília: 5h–12h dia, 12h–18h tarde, 18h–5h noite. */
export function greetingFor(now: Date): Greeting {
  const h = localHour(now);
  if (h >= 5 && h < 12) return "Bom dia";
  if (h >= 12 && h < 18) return "Boa tarde";
  return "Boa noite";
}

export type NowPeriod = "MANHA" | "TARDE" | "NOITE";

/** Período das rotinas que combina com agora: MANHA 5–12h, TARDE 12–18h, NOITE 18–24h e 0–5h. */
export function currentPeriod(now: Date): NowPeriod {
  const h = localHour(now);
  if (h >= 5 && h < 12) return "MANHA";
  if (h >= 12 && h < 18) return "TARDE";
  return "NOITE";
}

const PERIOD_TEXT: Record<NowPeriod, { label: string; noun: string; emoji: string }> = {
  MANHA: { label: "Manhã", noun: "manhã", emoji: "🌅" },
  TARDE: { label: "Tarde", noun: "tarde", emoji: "☀️" },
  NOITE: { label: "Noite", noun: "noite", emoji: "🌙" },
};

export function periodText(p: NowPeriod): { label: string; noun: string; emoji: string } {
  return PERIOD_TEXT[p];
}

/** Primeiro nome de uma pessoa ("Ana Paula Souza" → "Ana"). */
export function firstName(name: string | null | undefined): string {
  return (name ?? "").trim().split(/\s+/)[0] ?? "";
}

export function capitalize(s: string): string {
  return s ? s.charAt(0).toLocaleUpperCase("pt-BR") + s.slice(1) : s;
}

/** "Terça-feira, 6 de outubro" (dia de Brasília). */
export function todayLabel(now: Date): string {
  return capitalize(formatWeekdayLong(now));
}

/** "Bom dia, Ana" (sem nome: só a saudação). */
export function greetingLine(now: Date, userName: string): string {
  const first = firstName(userName);
  return first ? `${greetingFor(now)}, ${first}` : greetingFor(now);
}

/* ───────────── Rotina agora ───────────── */

/** Quantas rotinas aparecem no cartão "Rotina agora". */
export const ROUTINES_ON_HOME = 3;

const KIND_ORDER: Record<string, number> = { ROTINA: 0, PRIMEIRO_DEPOIS: 1, HISTORIA: 2 };

/**
 * Rotinas que combinam com o período de agora (ou "Qualquer hora"; período
 * desconhecido conta como "Qualquer hora"). Ordem: período exato primeiro,
 * depois rotinas passo a passo, Primeiro/Depois e histórias; por fim, nome.
 */
export function routinesForNow<T extends { kind: string; period: string; title: string }>(
  routines: readonly T[],
  period: NowPeriod
): T[] {
  const norm = (p: string) => (p === "MANHA" || p === "TARDE" || p === "NOITE" ? p : "QUALQUER");
  return routines
    .filter((r) => {
      const p = norm(r.period);
      return p === period || p === "QUALQUER";
    })
    .sort((a, b) => {
      const exact = Number(norm(b.period) === period) - Number(norm(a.period) === period);
      if (exact !== 0) return exact;
      const kind = (KIND_ORDER[a.kind] ?? 3) - (KIND_ORDER[b.kind] ?? 3);
      if (kind !== 0) return kind;
      return a.title.localeCompare(b.title, "pt-BR", { sensitivity: "base" });
    });
}

/* ───────────── Esta semana ───────────── */

export type CrisisTrend = {
  current: number;
  previous: number;
  diff: number;
  direction: "up" | "down" | "same";
  arrow: "↑" | "↓" | "=";
  /** Frase curta e sem julgamento sobre a variação. */
  text: string;
  /** Cor do texto: menos crises em verde, mais em amarelo, igual neutro. */
  tone?: "pos" | "warn";
};

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** "Nenhuma crise", "1 crise", "4 crises". */
export function crisesLabel(n: number): string {
  return n === 0 ? "Nenhuma crise" : plural(n, "crise", "crises");
}

/** Crises desta semana comparadas com a semana anterior. */
export function crisisTrend(current: number, previous: number): CrisisTrend {
  const diff = current - previous;
  if (diff < 0) {
    return { current, previous, diff, direction: "down", arrow: "↓", tone: "pos", text: `${-diff} a menos que na semana anterior` };
  }
  if (diff > 0) {
    return { current, previous, diff, direction: "up", arrow: "↑", tone: "warn", text: `${diff} a mais que na semana anterior` };
  }
  return {
    current,
    previous,
    diff,
    direction: "same",
    arrow: "=",
    text: current === 0 ? "Nenhuma crise registrada nas duas últimas semanas" : "Igual à semana anterior",
  };
}

/** Quantas frases dos padrões aparecem no cartão da semana. */
export const INSIGHTS_ON_HOME = 2;

/* ───────────── Remédios, documentos e perguntas ───────────── */

/** "2 de 3 registrados". */
export function dosesSummary(recorded: number, total: number): string {
  return `${recorded} de ${total} ${total === 1 ? "registrado" : "registrados"}`;
}

/** "1 documento vencido e 2 vencendo nos próximos 30 dias" (vazio sem nenhum). */
export function docsAlertText(expired: number, soon: number, days = 30): string {
  const exp = expired > 0 ? `${plural(expired, "documento vencido", "documentos vencidos")}` : "";
  if (expired > 0 && soon > 0) return `${exp} e ${soon} vencendo nos próximos ${days} dias`;
  if (expired > 0) return exp;
  if (soon > 0) return `${plural(soon, "documento vence", "documentos vencem")} nos próximos ${days} dias`;
  return "";
}

export type HomeDocLike = { kind: string; expiresAt: Date | null; issuedAt?: Date | null; createdAt?: Date | null };

/** Tipos genéricos: dois documentos "Outro" quase nunca são o mesmo papel renovado. */
const GENERIC_DOC_KINDS = new Set(["OUTRO"]);

/**
 * `b` é mais novo que `a`: emitido depois (quando os dois têm data de
 * emissão), senão vale até depois, senão foi cadastrado depois.
 */
function isNewer(b: HomeDocLike, a: HomeDocLike): boolean {
  if (a.issuedAt && b.issuedAt) return b.issuedAt.getTime() > a.issuedAt.getTime();
  if (a.expiresAt && b.expiresAt) return b.expiresAt.getTime() > a.expiresAt.getTime();
  if (a.createdAt && b.createdAt) return b.createdAt.getTime() > a.createdAt.getTime();
  return false;
}

/**
 * Documentos que pedem atenção na tela inicial (vencidos ou vencendo em até
 * 30 dias). Um documento vencido não conta quando existe outro do mesmo tipo,
 * mais novo e ainda válido (sem validade, em dia ou vencendo): é a receita
 * renovada cobrindo as antigas, como no checklist da Saúde. Assim a família
 * não precisa apagar o histórico para o aviso sumir.
 */
export function docsNeedingAttention<T extends HomeDocLike>(docs: readonly T[], now: Date): T[] {
  return docs.filter((d) => {
    if (!needsAttention(d.expiresAt, now)) return false;
    if (docStatus(d.expiresAt, now).kind !== "VENCIDO" || !d.kind || GENERIC_DOC_KINDS.has(d.kind)) return true;
    const replaced = docs.some(
      (o) => o !== d && o.kind === d.kind && docStatus(o.expiresAt, now).kind !== "VENCIDO" && isNewer(o, d)
    );
    return !replaced;
  });
}

/** "1 pergunta anotada para a próxima consulta". */
export function questionsText(n: number): string {
  return `${plural(n, "pergunta anotada", "perguntas anotadas")} para a próxima consulta`;
}

/* ───────────── "Como foi?" ───────────── */

/** Quantas ocorrências sem presença aparecem na tela inicial. */
export const PENDING_ON_HOME = 3;
/** Até quantos dias para trás a tela inicial pergunta "Como foi?" (igual à agenda). */
export const PENDING_LOOKBACK_DAYS = 14;
/** Quantos compromissos de hoje aparecem antes do "ver mais na agenda". */
export const TODAY_ON_HOME = 6;

/* ───────────── Primeiros passos ───────────── */

export type FirstStepKey = "FICHA" | "AGENDA" | "DIARIO" | "ROTINA" | "CONVITE" | "RECUPERACAO" | "DUAS_ETAPAS";

export type FirstStepsInput = {
  /** child.likes ou child.calming preenchidos. */
  profileFilled: boolean;
  /** Algum compromisso na agenda da família. */
  hasEvent: boolean;
  /** Algum registro no diário. */
  hasLog: boolean;
  /** Alguma rotina visual. */
  hasRoutine: boolean;
  /** Mais de uma pessoa na família ou algum convite criado. */
  invitedSomeone: boolean;
  /** user.recoveryCodeHash */
  hasRecoveryCode: boolean;
  /** user.totpEnabled */
  totpEnabled: boolean;
};

export type FirstStep = { key: FirstStepKey; emoji: string; title: string; hint: string; href: string; done: boolean };

export type FirstSteps = {
  steps: FirstStep[];
  done: number;
  total: number;
  pct: number;
  /** Lista completa: some quando falta só 1. Lista curta (só a conta): some quando tudo estiver feito. */
  visible: boolean;
  /** Primeiro passo ainda não feito. */
  next: FirstStep | null;
};

/**
 * Checklist de começo. Quem só visualiza (VIEWER) não cadastra nada na
 * família, então vê só os passos de proteger a própria conta.
 */
export function firstSteps(input: FirstStepsInput, opts: { canEdit: boolean; childName: string }): FirstSteps {
  const given = opts.childName.trim();
  const name = given || "a criança";
  const all: FirstStep[] = [
    {
      key: "FICHA",
      emoji: "📋",
      title: given ? `Completar a ficha de ${given}` : "Completar a ficha da criança",
      hint: "Do que gosta e o que acalma: ajuda quem cuida junto.",
      href: "/crianca/editar",
      done: input.profileFilled,
    },
    {
      key: "AGENDA",
      emoji: "🗓️",
      title: "Cadastrar uma terapia ou consulta",
      hint: "Com lembrete no calendário do celular.",
      href: "/agenda/novo",
      done: input.hasEvent,
    },
    {
      key: "DIARIO",
      emoji: "📓",
      title: "Fazer o primeiro registro no diário",
      hint: "Humor, sono, comida, crise ou conquista.",
      href: "/diario",
      done: input.hasLog,
    },
    {
      key: "ROTINA",
      emoji: "🧩",
      title: "Criar uma rotina visual",
      hint: `Ajuda ${name} a saber o que vem agora.`,
      href: "/rotinas",
      done: input.hasRoutine,
    },
    {
      key: "CONVITE",
      emoji: "👥",
      title: "Convidar alguém para cuidar junto",
      hint: "Pai, avó, terapeuta: cada pessoa com o seu acesso.",
      href: "/familia",
      done: input.invitedSomeone,
    },
    {
      key: "RECUPERACAO",
      emoji: "🔑",
      title: "Gerar o código de recuperação",
      hint: "Para voltar a entrar se esquecer a senha.",
      href: "/seguranca",
      done: input.hasRecoveryCode,
    },
    {
      key: "DUAS_ETAPAS",
      emoji: "🛡️",
      title: "Ativar a verificação em duas etapas",
      hint: "Mais proteção para os dados da família.",
      href: "/seguranca",
      done: input.totpEnabled,
    },
  ];
  const steps = opts.canEdit ? all : all.filter((s) => s.key === "RECUPERACAO" || s.key === "DUAS_ETAPAS");
  const done = steps.filter((s) => s.done).length;
  const total = steps.length;
  const remaining = total - done;
  const full = steps.length === all.length;
  return {
    steps,
    done,
    total,
    pct: total ? Math.round((done / total) * 100) : 100,
    visible: remaining > (full ? 1 : 0),
    next: steps.find((s) => !s.done) ?? null,
  };
}

/** Conta nova (quase nada feito): os primeiros passos sobem para o topo da tela. */
export function firstStepsOnTop(fs: FirstSteps): boolean {
  return fs.visible && fs.total > 2 && fs.done <= 2;
}

/* ───────────── Atalhos ───────────── */

export type Shortcut = { href: string; emoji: string; label: string; editorOnly: boolean };

export const SHORTCUTS: readonly Shortcut[] = [
  { href: "/diario/novo?tipo=CRISE", emoji: "🌩️", label: "Registrar crise", editorOnly: true },
  { href: "/diario/novo?tipo=SONO", emoji: "🌙", label: "Sono", editorOnly: true },
  { href: "/diario/novo?tipo=ALIMENTACAO", emoji: "🍎", label: "Alimentação", editorOnly: true },
  { href: "/diario/novo?tipo=CONQUISTA", emoji: "⭐", label: "Conquista", editorOnly: true },
  { href: "/rotinas", emoji: "🧩", label: "Rotina", editorOnly: false },
  { href: "/relatorios", emoji: "📑", label: "Relatório", editorOnly: false },
];

/** Quem só visualiza vê só os atalhos de leitura. */
export function shortcutsFor(canEdit: boolean): Shortcut[] {
  return SHORTCUTS.filter((s) => canEdit || !s.editorOnly);
}

/* ───────────── Emergência ───────────── */

export const EMERGENCY_NUMBERS = [
  { number: "192", name: "SAMU", spoken: "SAMU, emergência médica" },
  { number: "193", name: "Bombeiros", spoken: "Corpo de Bombeiros" },
  { number: "188", name: "CVV", spoken: "CVV, apoio emocional, 24 horas" },
] as const;

/* ───────────── Parâmetros de URL ───────────── */

/** ?salvo=<id> vindo do humor rápido: só aceita um id com cara de cuid. */
export function savedIdParam(v: string | string[] | undefined): string | null {
  const s = Array.isArray(v) ? v[0] : v;
  return s && /^[A-Za-z0-9_-]{1,40}$/.test(s) ? s : null;
}

/* ───────────── Menu "Mais" ───────────── */

export type MoreItem = { href: string; emoji: string; title: string; subtitle: string; editorOnly?: boolean };
export type MoreGroup = { key: string; title: string; items: MoreItem[] };

/**
 * Todas as áreas do app, agrupadas. Itens de criar/compartilhar somem para
 * quem só visualiza (as telas também se protegem sozinhas).
 */
export function moreGroups(opts: { canEdit: boolean; childName?: string | null; totpEnabled: boolean }): MoreGroup[] {
  const name = opts.childName?.trim();
  const groups: MoreGroup[] = [
    {
      key: "crianca",
      title: "Criança",
      items: [
        { href: "/crianca", emoji: "📋", title: "Ficha", subtitle: name ? `Tudo sobre ${name} num lugar só` : "Gostos, o que acalma, comunicação" },
        { href: "/crianca/cartao", emoji: "🪪", title: "Cartão de apresentação", subtitle: "Para a escola, a babá ou uma consulta nova" },
        { href: "/crianca/nova", emoji: "➕", title: "Adicionar criança", subtitle: "Cuida de mais de uma? Cadastre aqui", editorOnly: true },
      ],
    },
    {
      key: "saude",
      title: "Saúde",
      items: [
        { href: "/saude", emoji: "🩺", title: "Painel da saúde", subtitle: "Remédios de hoje, documentos e perguntas" },
        { href: "/saude/medicacoes", emoji: "💊", title: "Medicações", subtitle: "Horários e doses do que foi prescrito" },
        { href: "/saude/documentos", emoji: "📄", title: "Documentos", subtitle: "Laudo, receitas, CIPTEA e validades" },
        { href: "/saude/equipe", emoji: "👩‍⚕️", title: "Equipe", subtitle: "Terapeutas, médicos, escola e rede de apoio" },
        { href: "/saude/perguntas", emoji: "❓", title: "Perguntas para a consulta", subtitle: "Anote para não esquecer na hora" },
      ],
    },
    {
      key: "diario",
      title: "Diário",
      items: [
        { href: "/padroes", emoji: "📊", title: "Padrões", subtitle: "O que os registros mostram" },
        { href: "/diario/alimentos", emoji: "🥦", title: "Seletividade alimentar", subtitle: "Aceita, experimentando e recusa" },
        { href: "/diario/conquistas", emoji: "⭐", title: "Conquistas", subtitle: "Cada passo, comemorado" },
      ],
    },
    {
      key: "relatorios",
      title: "Relatórios",
      items: [
        { href: "/relatorios", emoji: "📑", title: "Gerar relatório", subtitle: "Resumo para levar à consulta ou à escola" },
        {
          href: "/relatorios/compartilhar",
          emoji: "🔗",
          title: "Compartilhar com a equipe",
          subtitle: "Link seguro, com prazo para expirar",
          editorOnly: true,
        },
      ],
    },
    {
      key: "direitos",
      title: "Direitos e informação",
      items: [
        { href: "/direitos", emoji: "⚖️", title: "Guia de direitos", subtitle: "CIPTEA, BPC, plano de saúde e escola" },
        { href: "/direitos/modelos", emoji: "📝", title: "Modelos de documentos", subtitle: "Pedidos e cartas prontos para adaptar" },
        { href: "/aprender", emoji: "💡", title: "Aprender", subtitle: "Textos curtos e confiáveis sobre autismo" },
        { href: "/sinais", emoji: "🔎", title: "Sinais de alerta", subtitle: "O que observar em cada idade" },
      ],
    },
    {
      key: "voce",
      title: "Você",
      items: [
        { href: "/cuidar", emoji: "💙", title: "Cuidar de mim", subtitle: "Como você está? Um minuto só seu" },
        { href: "/cuidar/respirar", emoji: "🌬️", title: "Respirar 1 minuto", subtitle: "Uma pausa guiada para acalmar" },
      ],
    },
    {
      key: "familia",
      title: "Família",
      items: [
        { href: "/familia", emoji: "👨‍👩‍👧", title: "Pessoas e convites", subtitle: "Quem cuida junto e o que cada um pode fazer" },
        {
          href: "/agenda/assinar",
          emoji: "📲",
          title: "Agenda no celular",
          subtitle: "Lembretes das terapias no seu calendário",
          editorOnly: true,
        },
      ],
    },
    {
      key: "conta",
      title: "Conta",
      items: [
        {
          href: "/seguranca",
          emoji: "🔒",
          title: "Segurança e privacidade",
          subtitle: opts.totpEnabled ? "Verificação em duas etapas ativada" : "Senha, verificação em duas etapas e seus dados",
        },
      ],
    },
  ];
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => opts.canEdit || !i.editorOnly) }))
    .filter((g) => g.items.length > 0);
}
