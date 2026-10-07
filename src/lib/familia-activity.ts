/*
 * "Atividade recente" da família: traduz o AuditLog (ação + entidade) para
 * uma frase curta em português ("Ana adicionou um registro do diário").
 * Puro, testado em familia-activity.test.ts.
 *
 * O resumo do AuditLog nunca tem dado sensível (regra do audit()), então
 * pode aparecer como detalhe para quem já vê os dados da família.
 */

/** Entidades com artigo, para a frase ficar natural. */
export const ACTIVITY_ENTITIES: Record<string, { text: string; emoji: string }> = {
  LogEntry: { text: "um registro do diário", emoji: "📝" },
  Event: { text: "um compromisso", emoji: "🗓️" },
  EventAttendance: { text: "a presença de um compromisso", emoji: "✅" },
  Routine: { text: "uma rotina", emoji: "🧩" },
  RoutineRun: { text: "uma rotina concluída", emoji: "🌟" },
  Medication: { text: "uma medicação", emoji: "💊" },
  MedicationDose: { text: "uma dose de medicação", emoji: "💊" },
  Child: { text: "o cadastro da criança", emoji: "🧒" },
  ChildDocument: { text: "um documento", emoji: "📄" },
  Contact: { text: "um contato da equipe", emoji: "👥" },
  FoodItem: { text: "um alimento", emoji: "🍎" },
  Milestone: { text: "uma conquista", emoji: "⭐" },
  Question: { text: "uma pergunta para a consulta", emoji: "❓" },
  RightProgress: { text: "o andamento de um direito", emoji: "⚖️" },
  ShareLink: { text: "um link do relatório", emoji: "🔗" },
  Invite: { text: "um convite", emoji: "✉️" },
  Family: { text: "os dados da família", emoji: "🏡" },
  Membership: { text: "uma pessoa da família", emoji: "👤" },
  Report: { text: "um relatório", emoji: "📊" },
  User: { text: "a própria conta", emoji: "👤" },
};

export const ACTIVITY_VERBS: Record<string, string> = {
  CREATE: "adicionou",
  UPDATE: "editou",
  DELETE: "excluiu",
  SHARE: "compartilhou",
  INVITE: "convidou",
  REVOKE: "cancelou",
  ARCHIVE: "arquivou",
  RESTORE: "reativou",
  EXPORT: "exportou",
  JOIN: "entrou na família",
  LEAVE: "saiu da família",
};

/** Entidades que nunca aparecem para a família (dados pessoais). */
const PRIVATE_ENTITIES = new Set(["SelfCareCheckin"]);

export function isVisibleActivity(entity: string): boolean {
  return !PRIVATE_ENTITIES.has(entity);
}

export type ActivityInput = {
  action: string;
  entity: string;
  /** Nome de quem é o alvo, quando a entidade é uma pessoa (Membership). */
  targetName?: string | null;
  /** O alvo é quem está lendo ("mudou o seu papel"). */
  targetIsYou?: boolean;
};

/**
 * O que a pessoa fez, sem o nome dela: "adicionou um registro do diário",
 * "entrou na família", "mudou o papel de Pedro".
 */
export function activityPhrase({ action, entity, targetName, targetIsYou = false }: ActivityInput): string {
  const target = targetName?.trim() || "uma pessoa";
  if (action === "JOIN") return "entrou na família";
  if (action === "LEAVE") return "saiu da família";
  if (entity === "Membership") {
    if (action === "ROLE") return targetIsYou ? "mudou o seu papel" : `mudou o papel de ${target}`;
    if (action === "REMOVE" || action === "DELETE") return targetIsYou ? "removeu você da família" : `removeu ${target} da família`;
    if (action === "UPDATE") return targetIsYou ? "atualizou a sua relação com a família" : `atualizou a relação de ${target} com a família`;
  }
  if (entity === "Invite") {
    if (action === "INVITE" || action === "CREATE") return "convidou uma pessoa para a família";
    if (action === "REVOKE" || action === "DELETE") return "cancelou um convite";
  }
  if (entity === "Family" && action === "UPDATE") return "editou os dados da família";
  if (action === "AI_SUMMARY") return "gerou um resumo com IA";
  if (action === "EXPORT") return "exportou os dados";
  if (entity === "Child" && action === "ARCHIVE") return "arquivou o cadastro de uma criança";
  if (entity === "Child" && action === "RESTORE") return "reativou o cadastro de uma criança";
  if (entity === "Child" && action === "CREATE") return "cadastrou uma criança";
  if (entity === "RoutineRun" && action === "CREATE") return "concluiu uma rotina";
  if (entity === "EventAttendance" && action === "UPDATE") return "anotou a presença de um compromisso";
  if (entity === "EventAttendance" && action === "DELETE") return "desfez a presença de um compromisso";
  if (entity === "MedicationDose" && action === "UPDATE") return "anotou uma dose de medicação";
  if (entity === "MedicationDose" && action === "DELETE") return "desfez uma dose de medicação";
  if (entity === "ShareLink" && action === "SHARE") return "compartilhou um link do relatório";

  const what = ACTIVITY_ENTITIES[entity]?.text ?? "um item";
  const verb = ACTIVITY_VERBS[action];
  return verb ? `${verb} ${what}` : `mexeu ${withEm(what)}`;
}

/** "em" + artigo com contração: "no cadastro", "na presença", "em um item". */
function withEm(what: string): string {
  const m = /^(o|a|os|as) (.*)$/.exec(what);
  return m ? `n${m[1]} ${m[2]}` : `em ${what}`;
}

export function activityEmoji(entity: string, action: string): string {
  if (action === "JOIN") return "👋";
  if (action === "LEAVE") return "🚪";
  return ACTIVITY_ENTITIES[entity]?.emoji ?? "•";
}

/** Entidades em que o entityId é o id de uma pessoa (para buscar o nome). */
export function targetsPerson(entity: string): boolean {
  return entity === "Membership";
}
