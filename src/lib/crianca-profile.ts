/*
 * Ficha da criança: campos, textos de ajuda e validação do formulário
 * (Zod). Puro: sem banco e sem criptografia — a server action cifra os
 * textos longos. Testado em crianca-profile.test.ts.
 */

import { z } from "zod";
import { CHILD_COLORS, CHILD_EMOJIS, COMMUNICATION, DIAGNOSIS_STATUS, SUPPORT_LEVELS, type Option } from "./constants";
import { optDateStr, optText, text } from "./forms";
import { ageInMonths, ageLabel, parseLocalDate, todayKey } from "./dates";

/** Os textos longos da ficha (todos cifrados no banco). */
export const PROFILE_FIELDS = [
  {
    key: "likes",
    title: "Do que gosta",
    emoji: "💛",
    empty: "Brinquedos, temas, desenhos, músicas, hiperfocos. Ajuda quem chega a criar vínculo.",
    placeholder: "Ex.: dinossauros, trens, a música da galinha pintadinha, brincar com água",
  },
  {
    key: "dislikes",
    title: "O que incomoda",
    emoji: "⚡",
    empty: "Barulhos, texturas, situações e gatilhos conhecidos. Evita sofrimento desnecessário.",
    placeholder: "Ex.: secador de cabelo, etiqueta na roupa, filas, mudança de rotina sem aviso",
  },
  {
    key: "sensory",
    title: "Perfil sensorial",
    emoji: "🌈",
    empty: "Como reage a sons, luzes, toque, cheiros e movimento — o que busca e o que evita.",
    placeholder: "Ex.: gosta de pressão forte e de balançar; evita luz forte e cheiro de perfume",
  },
  {
    key: "calming",
    title: "O que acalma",
    emoji: "🫧",
    empty: "O que funciona quando a criança fica sobrecarregada. Ouro para a escola e a babá.",
    placeholder: "Ex.: abafador de ruído, cantinho com pouca luz, abraço apertado, o paninho azul",
  },
  {
    key: "communicationTips",
    title: "Como se comunicar",
    emoji: "💬",
    empty: "Frases curtas? Figuras? Dar tempo para responder? Conte como falar com a criança.",
    placeholder: "Ex.: fale devagar e com frases curtas; mostre a figura antes; espere a resposta",
  },
  {
    key: "allergies",
    title: "Alergias",
    emoji: "⚠️",
    empty: "Alergias a remédios, alimentos ou materiais. Se não tiver, escreva “nenhuma conhecida”.",
    placeholder: "Ex.: dipirona; corante vermelho. Ou: nenhuma conhecida",
  },
  {
    key: "healthNotes",
    title: "Saúde",
    emoji: "🩺",
    empty: "Condições associadas e observações de saúde que a equipe precisa saber.",
    placeholder: "Ex.: epilepsia controlada; intestino preso com frequência",
  },
  {
    key: "healthPlan",
    title: "Plano de saúde",
    emoji: "💳",
    empty: "Nome do plano e número da carteirinha, para ter à mão nas consultas.",
    placeholder: "Ex.: Unimed — carteirinha 0 123 456789012345",
  },
] as const;

export type ProfileFieldKey = (typeof PROFILE_FIELDS)[number]["key"];

export const PROFILE_KEYS = PROFILE_FIELDS.map((f) => f.key) as ProfileFieldKey[];

/** Quantos textos da ficha estão preenchidos. */
export function profileCompleteness(values: Partial<Record<ProfileFieldKey, string | null | undefined>>): {
  filled: number;
  total: number;
  pct: number;
} {
  const total = PROFILE_FIELDS.length;
  const filled = PROFILE_FIELDS.filter((f) => (values[f.key] ?? "").trim().length > 0).length;
  return { filled, total, pct: Math.round((filled / total) * 100) };
}

/* ───────────── Cores e opções ───────────── */

const COLOR_NAMES: Record<string, string> = {
  "#3b82a0": "Azul-petróleo",
  "#5b8def": "Azul",
  "#7a5ab8": "Roxo",
  "#2f9e7a": "Verde",
  "#d98a3a": "Laranja",
  "#c95b7a": "Rosa",
  "#4a6fa5": "Azul-acinzentado",
};

export function colorName(hex: string): string {
  return COLOR_NAMES[hex.toLowerCase()] ?? "Cor";
}

/** Comunicação com a opção de não informar (valor vazio → null no banco). */
export const COMMUNICATION_OPTIONAL: readonly Option[] = [...COMMUNICATION, { value: "", label: "Não informar" }];

/** Como a criança se comunica, em primeira pessoa (cartão de apresentação). */
export const COMMUNICATION_FIRST_PERSON: Record<string, string> = {
  VERBAL: "Eu falo frases.",
  POUCO_VERBAL: "Eu falo poucas palavras.",
  NAO_VERBAL: "Eu não falo com palavras, mas me comunico do meu jeito.",
  CAA: "Eu uso comunicação alternativa (figuras, prancha ou tablet).",
};

/** Idade em texto: "3 anos e 2 meses"; bebê com menos de 1 mês; "" sem data ou data futura. */
export function ageText(birth: Date | null | undefined, now: Date = new Date()): string {
  if (!birth || birth.getTime() > now.getTime()) return "";
  return ageInMonths(birth, now) < 1 ? "Menos de 1 mês" : ageLabel(birth, now);
}

/** Como chamar a criança nas frases: apelido ou primeiro nome. */
export function callName(child: { name: string; nickname?: string | null }): string {
  return child.nickname?.trim() || child.name.trim().split(/\s+/)[0] || "a criança";
}

/* ───────────── Formulário ───────────── */

const inList = (list: readonly string[], msg: string) => z.string().refine((v) => list.includes(v), msg);
const optOption = (list: readonly Option[], msg = "Opção inválida") =>
  z
    .string()
    .refine((v) => list.some((o) => o.value === v), msg)
    .optional();

const longText = optText(2000);

export const childFormSchema = z.object({
  name: text(60, "Informe o nome da criança"),
  nickname: optText(40),
  birthDate: optDateStr(),
  emoji: inList(CHILD_EMOJIS, "Escolha um dos símbolos").default(CHILD_EMOJIS[0]),
  color: inList(CHILD_COLORS, "Escolha uma das cores").default(CHILD_COLORS[0]),
  diagnosisStatus: inList(
    DIAGNOSIS_STATUS.map((o) => o.value),
    "Escolha a situação do diagnóstico"
  ).default("DIAGNOSTICADO"),
  diagnosisDate: optDateStr(),
  supportLevel: optOption(SUPPORT_LEVELS),
  communication: optOption(COMMUNICATION),
  school: optText(80),
  schoolGrade: optText(40),
  likes: longText,
  dislikes: longText,
  sensory: longText,
  calming: longText,
  communicationTips: longText,
  allergies: longText,
  healthNotes: longText,
  healthPlan: longText,
});

export type ChildFormInput = z.infer<typeof childFormSchema>;

/** Confere datas (nascimento e diagnóstico). Devolve a mensagem de erro ou null. */
export function validateChildDates(d: { birthDate?: string; diagnosisDate?: string }, now: Date = new Date()): string | null {
  const today = todayKey(now);
  if (d.birthDate) {
    if (d.birthDate > today) return "A data de nascimento não pode ser no futuro.";
    if (d.birthDate < "1990-01-01") return "Confira a data de nascimento.";
  }
  if (d.diagnosisDate) {
    if (d.diagnosisDate > today) return "A data do diagnóstico não pode ser no futuro.";
    if (d.birthDate && d.diagnosisDate < d.birthDate) return "A data do diagnóstico não pode ser antes do nascimento.";
    if (d.diagnosisDate < "1990-01-01") return "Confira a data do diagnóstico.";
  }
  return null;
}

/** Colunas simples (não cifradas) do Child a partir do formulário validado. */
export function childPlainColumns(d: ChildFormInput) {
  return {
    name: d.name,
    nickname: d.nickname ?? null,
    birthDate: d.birthDate ? parseLocalDate(d.birthDate) : null,
    emoji: d.emoji,
    color: d.color,
    diagnosisStatus: d.diagnosisStatus,
    diagnosisDate: d.diagnosisDate ? parseLocalDate(d.diagnosisDate) : null,
    supportLevel: d.supportLevel ?? null,
    communication: d.communication ?? null,
    school: d.school ?? null,
    schoolGrade: d.schoolGrade ?? null,
  };
}
