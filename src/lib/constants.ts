/*
 * Valores válidos e rótulos em português. O banco guarda `value`;
 * a tela mostra `label` (e `emoji` quando houver). Use labelOf()/optionOf().
 */

export type Option = { value: string; label: string; emoji?: string; color?: string; hint?: string };

export function optionOf(list: readonly Option[], value: string | null | undefined): Option | undefined {
  return list.find((o) => o.value === value);
}

export function labelOf(list: readonly Option[], value: string | null | undefined, fallback = "—"): string {
  return optionOf(list, value)?.label ?? fallback;
}

// ───────── Família ─────────

export const ROLES = [
  { value: "OWNER", label: "Responsável principal", hint: "Pode tudo, inclusive convidar pessoas" },
  { value: "EDITOR", label: "Pode registrar e editar", hint: "Pai, avós, cuidadora" },
  { value: "VIEWER", label: "Só visualiza", hint: "Terapeuta, professora" },
] as const satisfies readonly Option[];

export const RELATIONS = [
  { value: "MAE", label: "Mãe" },
  { value: "PAI", label: "Pai" },
  { value: "AVO", label: "Avó / Avô" },
  { value: "TIO", label: "Tia / Tio" },
  { value: "IRMAO", label: "Irmã / Irmão" },
  { value: "CUIDADOR", label: "Cuidador(a) / Babá" },
  { value: "TERAPEUTA", label: "Terapeuta" },
  { value: "PROFESSOR", label: "Professor(a) / Escola" },
  { value: "OUTRO", label: "Outro" },
] as const satisfies readonly Option[];

// ───────── Criança ─────────

export const DIAGNOSIS_STATUS = [
  { value: "SUSPEITA", label: "Suspeita (ainda sem avaliação)" },
  { value: "EM_AVALIACAO", label: "Em avaliação" },
  { value: "DIAGNOSTICADO", label: "Diagnóstico de TEA" },
] as const satisfies readonly Option[];

export const SUPPORT_LEVELS = [
  { value: "NIVEL_1", label: "Nível 1 de suporte" },
  { value: "NIVEL_2", label: "Nível 2 de suporte" },
  { value: "NIVEL_3", label: "Nível 3 de suporte" },
  { value: "NAO_SEI", label: "Não sei / não informado" },
] as const satisfies readonly Option[];

export const COMMUNICATION = [
  { value: "VERBAL", label: "Fala frases" },
  { value: "POUCO_VERBAL", label: "Fala poucas palavras" },
  { value: "NAO_VERBAL", label: "Não fala" },
  { value: "CAA", label: "Usa comunicação alternativa (CAA)" },
] as const satisfies readonly Option[];

export const CHILD_EMOJIS = ["🧩", "🦖", "🚀", "🦄", "🐢", "🌈", "⭐", "🐳", "🦁", "🚂", "🎨", "⚽"] as const;
export const CHILD_COLORS = ["#3b82a0", "#5b8def", "#7a5ab8", "#2f9e7a", "#d98a3a", "#c95b7a", "#4a6fa5"] as const;

// ───────── Equipe e rede ─────────

export const CONTACT_KINDS = [
  { value: "FONO", label: "Fonoaudiólogo(a)", emoji: "🗣️" },
  { value: "TO", label: "Terapeuta ocupacional", emoji: "🧸" },
  { value: "PSICOLOGO", label: "Psicólogo(a) / ABA", emoji: "🧠" },
  { value: "NEUROPEDIATRA", label: "Neuropediatra", emoji: "🩺" },
  { value: "PEDIATRA", label: "Pediatra", emoji: "👩‍⚕️" },
  { value: "PSIQUIATRA", label: "Psiquiatra infantil", emoji: "💊" },
  { value: "NUTRICIONISTA", label: "Nutricionista", emoji: "🥦" },
  { value: "FISIO", label: "Fisioterapeuta", emoji: "🤸" },
  { value: "PSICOPEDAGOGO", label: "Psicopedagogo(a)", emoji: "📚" },
  { value: "MUSICOTERAPEUTA", label: "Musicoterapeuta", emoji: "🎵" },
  { value: "AT", label: "Acompanhante terapêutico", emoji: "🤝" },
  { value: "ESCOLA", label: "Escola / Professora", emoji: "🏫" },
  { value: "REDE_APOIO", label: "Rede de apoio (família, amigas)", emoji: "💛" },
  { value: "EMERGENCIA", label: "Emergência", emoji: "🚑" },
  { value: "OUTRO", label: "Outro", emoji: "📇" },
] as const satisfies readonly Option[];

// ───────── Agenda ─────────

export const EVENT_TYPES = [
  { value: "TERAPIA", label: "Terapia", emoji: "🧩", color: "#3b82a0" },
  { value: "CONSULTA", label: "Consulta", emoji: "🩺", color: "#5b8def" },
  { value: "ESCOLA", label: "Escola", emoji: "🏫", color: "#d98a3a" },
  { value: "EXAME", label: "Exame", emoji: "🧪", color: "#7a5ab8" },
  { value: "MEDICACAO", label: "Medicação / receita", emoji: "💊", color: "#c95b7a" },
  { value: "DOCUMENTO", label: "Documento / benefício", emoji: "📄", color: "#4a6fa5" },
  { value: "LAZER", label: "Lazer / passeio", emoji: "🎈", color: "#2f9e7a" },
  { value: "OUTRO", label: "Outro", emoji: "📌", color: "#75736b" },
] as const satisfies readonly Option[];

export const RECURRENCE = [
  { value: "NONE", label: "Não repete" },
  { value: "WEEKLY", label: "Toda semana" },
  { value: "BIWEEKLY", label: "A cada 2 semanas" },
  { value: "MONTHLY", label: "Todo mês" },
] as const satisfies readonly Option[];

export const ATTENDANCE = [
  { value: "REALIZADA", label: "Aconteceu", emoji: "✅" },
  { value: "FALTA", label: "Faltamos", emoji: "❌" },
  { value: "CANCELADA", label: "Cancelada", emoji: "🚫" },
  { value: "REMARCADA", label: "Remarcada", emoji: "🔁" },
] as const satisfies readonly Option[];

export const REMINDERS = [
  { value: "0", label: "Sem lembrete" },
  { value: "15", label: "15 minutos antes" },
  { value: "30", label: "30 minutos antes" },
  { value: "60", label: "1 hora antes" },
  { value: "120", label: "2 horas antes" },
  { value: "1440", label: "1 dia antes" },
] as const satisfies readonly Option[];

// ───────── Diário ─────────

export const LOG_TYPES = [
  { value: "HUMOR", label: "Humor", emoji: "🙂", color: "#5b8def" },
  { value: "CRISE", label: "Crise", emoji: "🌩️", color: "#c2412d" },
  { value: "SONO", label: "Sono", emoji: "🌙", color: "#7a5ab8" },
  { value: "ALIMENTACAO", label: "Alimentação", emoji: "🍎", color: "#2f9e7a" },
  { value: "CONQUISTA", label: "Conquista", emoji: "⭐", color: "#d98a3a" },
  { value: "SAUDE", label: "Saúde", emoji: "🌡️", color: "#c95b7a" },
  { value: "NOTA", label: "Anotação", emoji: "📝", color: "#75736b" },
] as const satisfies readonly Option[];

export const MOODS = [
  { value: "1", label: "Muito difícil", emoji: "😣" },
  { value: "2", label: "Difícil", emoji: "😟" },
  { value: "3", label: "Neutro", emoji: "😐" },
  { value: "4", label: "Bom", emoji: "🙂" },
  { value: "5", label: "Ótimo", emoji: "😄" },
] as const satisfies readonly Option[];

export const INTENSITY = [
  { value: "1", label: "Leve", emoji: "🟡" },
  { value: "2", label: "Moderada", emoji: "🟠" },
  { value: "3", label: "Forte", emoji: "🔴" },
] as const satisfies readonly Option[];

export const TRIGGERS = [
  { value: "BARULHO", label: "Barulho", emoji: "🔊" },
  { value: "LUZ", label: "Luz / brilho", emoji: "💡" },
  { value: "TOQUE", label: "Toque / roupa / textura", emoji: "🧦" },
  { value: "MULTIDAO", label: "Muita gente", emoji: "👥" },
  { value: "MUDANCA_ROTINA", label: "Mudança de rotina", emoji: "🔀" },
  { value: "TRANSICAO", label: "Trocar de atividade", emoji: "⏭️" },
  { value: "ESPERA", label: "Esperar / fila", emoji: "⏳" },
  { value: "NEGATIVA", label: "Ouvir um \"não\"", emoji: "✋" },
  { value: "TELA", label: "Desligar tela", emoji: "📱" },
  { value: "FOME", label: "Fome", emoji: "🍽️" },
  { value: "SONO", label: "Sono / cansaço", emoji: "😴" },
  { value: "DOR", label: "Dor / desconforto", emoji: "🤕" },
  { value: "COMUNICACAO", label: "Não conseguiu se comunicar", emoji: "💬" },
  { value: "LUGAR_NOVO", label: "Lugar novo", emoji: "🗺️" },
  { value: "NAO_SEI", label: "Não sei", emoji: "❔" },
] as const satisfies readonly Option[];

export const HELPED = [
  { value: "ESPACO_CALMO", label: "Lugar calmo", emoji: "🛋️" },
  { value: "ABRACO", label: "Abraço / pressão", emoji: "🤗" },
  { value: "FONE", label: "Abafador de ruído", emoji: "🎧" },
  { value: "OBJETO", label: "Objeto preferido", emoji: "🧸" },
  { value: "MUSICA", label: "Música", emoji: "🎵" },
  { value: "AGUA", label: "Água / banho", emoji: "💧" },
  { value: "TEMPO", label: "Esperar passar", emoji: "⏱️" },
  { value: "RESPIRACAO", label: "Respiração", emoji: "🌬️" },
  { value: "TELA", label: "Tela / vídeo", emoji: "📺" },
  { value: "SAIR_DO_LOCAL", label: "Sair do local", emoji: "🚪" },
  { value: "NADA", label: "Nada ajudou", emoji: "🤷" },
] as const satisfies readonly Option[];

export const LOCATIONS = [
  { value: "CASA", label: "Casa", emoji: "🏠" },
  { value: "ESCOLA", label: "Escola", emoji: "🏫" },
  { value: "TERAPIA", label: "Terapia", emoji: "🧩" },
  { value: "MERCADO", label: "Mercado / loja", emoji: "🛒" },
  { value: "RUA", label: "Rua / parque", emoji: "🌳" },
  { value: "CARRO", label: "Carro / ônibus", emoji: "🚗" },
  { value: "FESTA", label: "Festa / evento", emoji: "🎉" },
  { value: "OUTRO", label: "Outro", emoji: "📍" },
] as const satisfies readonly Option[];

export const SLEEP_QUALITY = [
  { value: "1", label: "Ruim", emoji: "😫" },
  { value: "2", label: "Regular", emoji: "😐" },
  { value: "3", label: "Boa", emoji: "😴" },
] as const satisfies readonly Option[];

export const FOOD_STATUS = [
  { value: "BEM", label: "Comeu bem", emoji: "😋" },
  { value: "POUCO", label: "Comeu pouco", emoji: "🥄" },
  { value: "RECUSOU", label: "Recusou", emoji: "🙅" },
] as const satisfies readonly Option[];

export const FOOD_ITEM_STATUS = [
  { value: "ACEITA", label: "Aceita", emoji: "✅" },
  { value: "EM_TESTE", label: "Experimentando", emoji: "🧪" },
  { value: "RECUSA", label: "Recusa", emoji: "⛔" },
] as const satisfies readonly Option[];

export const HEALTH_TAGS = [
  { value: "FEBRE", label: "Febre", emoji: "🤒" },
  { value: "INTESTINO_PRESO", label: "Intestino preso", emoji: "🚽" },
  { value: "DIARREIA", label: "Diarreia", emoji: "💩" },
  { value: "DOR", label: "Dor", emoji: "🤕" },
  { value: "GRIPE", label: "Gripe / resfriado", emoji: "🤧" },
  { value: "CONVULSAO", label: "Crise convulsiva", emoji: "⚡" },
  { value: "ALERGIA", label: "Alergia", emoji: "🌼" },
  { value: "MACHUCADO", label: "Machucado", emoji: "🩹" },
  { value: "EFEITO_REMEDIO", label: "Possível efeito de remédio", emoji: "💊" },
  { value: "OUTRO", label: "Outro", emoji: "📝" },
] as const satisfies readonly Option[];

export const MILESTONE_AREAS = [
  { value: "COMUNICACAO", label: "Comunicação", emoji: "🗣️" },
  { value: "SOCIAL", label: "Social", emoji: "🤝" },
  { value: "AUTONOMIA", label: "Autonomia", emoji: "🧦" },
  { value: "MOTOR", label: "Motor", emoji: "🤸" },
  { value: "ESCOLA", label: "Escola", emoji: "🏫" },
  { value: "SONO", label: "Sono", emoji: "🌙" },
  { value: "ALIMENTACAO", label: "Alimentação", emoji: "🍎" },
  { value: "OUTRO", label: "Outro", emoji: "⭐" },
] as const satisfies readonly Option[];

// ───────── Saúde ─────────

export const DOC_KINDS = [
  { value: "LAUDO", label: "Laudo", emoji: "📋" },
  { value: "RELATORIO_TERAPIA", label: "Relatório de terapia", emoji: "🗂️" },
  { value: "RECEITA", label: "Receita", emoji: "💊" },
  { value: "CIPTEA", label: "CIPTEA", emoji: "🪪" },
  { value: "CARTEIRINHA_PLANO", label: "Carteirinha do plano", emoji: "💳" },
  { value: "PEI", label: "PEI (escola)", emoji: "🏫" },
  { value: "EXAME", label: "Exame", emoji: "🧪" },
  { value: "DECLARACAO_ESCOLA", label: "Declaração escolar", emoji: "📄" },
  { value: "OUTRO", label: "Outro", emoji: "📎" },
] as const satisfies readonly Option[];

export const DOSE_STATUS = [
  { value: "DADA", label: "Dada", emoji: "✅" },
  { value: "PULADA", label: "Não foi dada", emoji: "⏭️" },
] as const satisfies readonly Option[];

// ───────── Rotinas ─────────

export const ROUTINE_KINDS = [
  { value: "ROTINA", label: "Rotina passo a passo", emoji: "🗓️", hint: "Sequência do dia: acordar, escovar os dentes, vestir…" },
  { value: "HISTORIA", label: "História social", emoji: "📖", hint: "Antecipa uma situação nova: dentista, viagem, escola nova" },
  { value: "PRIMEIRO_DEPOIS", label: "Primeiro / Depois", emoji: "➡️", hint: "Primeiro a tarefa, depois a recompensa" },
] as const satisfies readonly Option[];

export const ROUTINE_PERIODS = [
  { value: "MANHA", label: "Manhã", emoji: "🌅" },
  { value: "TARDE", label: "Tarde", emoji: "☀️" },
  { value: "NOITE", label: "Noite", emoji: "🌙" },
  { value: "QUALQUER", label: "Qualquer hora", emoji: "🕒" },
] as const satisfies readonly Option[];

// ───────── Direitos ─────────

export const RIGHT_STATUS = [
  { value: "NAO_INICIADO", label: "Não iniciado", emoji: "⚪" },
  { value: "EM_ANDAMENTO", label: "Em andamento", emoji: "🟡" },
  { value: "CONCLUIDO", label: "Conseguimos", emoji: "🟢" },
  { value: "NEGADO", label: "Negado / recorrer", emoji: "🔴" },
] as const satisfies readonly Option[];
