/*
 * Validação dos formulários do diário (Zod). Puro: sem banco e sem
 * criptografia — a server action cifra os textos depois. Testado em
 * diary.test.ts.
 */

import { z } from "zod";
import {
  FOOD_ITEM_STATUS,
  FOOD_STATUS,
  HEALTH_TAGS,
  HELPED,
  LOCATIONS,
  MILESTONE_AREAS,
  TRIGGERS,
  type Option,
} from "./constants";
import { checkbox, formObject, listOf, optText, text } from "./forms";
import {
  defaultMilestoneTitle,
  isLogType,
  mergeFoods,
  parseFoods,
  safeLocalDateTime,
  validateOccurredAt,
  validateSleepRange,
  type LogType,
} from "./diary";

// ───────── Peças ─────────

/** Ids (cuid) vindos de formulário: só letras, números, _ e -. */
export const idStr = (msg = "Registro inválido.") =>
  z.string({ required_error: msg }).trim().regex(/^[A-Za-z0-9_-]{1,40}$/, msg);

export const reqDate = (msg = "Informe a data") => z.string({ required_error: msg }).regex(/^\d{4}-\d{2}-\d{2}$/, msg);

export const reqTime = (msg = "Informe a hora") =>
  z
    .string({ required_error: msg })
    .regex(/^\d{2}:\d{2}(:\d{2})?$/, msg)
    .transform((v) => v.slice(0, 5));

export const reqInt = (min: number, max: number, msg: string) =>
  z.coerce.number({ required_error: msg, invalid_type_error: msg }).int(msg).min(min, msg).max(max, msg);

export const optIntIn = (min: number, max: number, msg: string) => reqInt(min, max, msg).optional();

export const reqOption = (list: readonly Option[], msg: string) =>
  z.string({ required_error: msg }).refine((v) => list.some((o) => o.value === v), msg);

export const optOption = (list: readonly Option[], msg = "Opção inválida") => reqOption(list, msg).optional();

const base = { childId: idStr("Criança inválida."), id: idStr().optional() };
const when = { date: reqDate("Informe o dia"), time: reqTime("Informe a hora") };
const note = optText(2000);

export const LOG_SCHEMAS = {
  HUMOR: z.object({ ...base, ...when, mood: reqInt(1, 5, "Escolha um dos rostinhos"), note }),
  CRISE: z.object({
    ...base,
    ...when,
    intensity: reqInt(1, 3, "Escolha a intensidade da crise"),
    durationMin: optIntIn(0, 720, "A duração deve ser um número de 0 a 720 minutos"),
    location: optOption(LOCATIONS, "Local inválido"),
    triggers: listOf(TRIGGERS),
    helped: listOf(HELPED),
    antecedent: optText(2000),
    behavior: optText(2000),
    consequence: optText(2000),
    note,
  }),
  SONO: z.object({
    ...base,
    sleepStartDate: reqDate("Informe o dia em que dormiu"),
    sleepStartTime: reqTime("Informe a hora em que dormiu"),
    sleepEndDate: reqDate("Informe o dia em que acordou"),
    sleepEndTime: reqTime("Informe a hora em que acordou"),
    wakings: optIntIn(0, 30, "Despertares: use um número de 0 a 30"),
    sleepQuality: optIntIn(1, 3, "Qualidade do sono inválida"),
    note,
  }),
  ALIMENTACAO: z.object({
    ...base,
    ...when,
    foodStatus: reqOption(FOOD_STATUS, "Conte como foi a refeição"),
    foods: optText(600),
    tryNew: checkbox(),
    newFoods: optText(300),
    note,
  }),
  CONQUISTA: z.object({
    ...base,
    ...when,
    note: text(1000, "Conte qual foi a conquista"),
    milestone: checkbox(),
    milestoneArea: optOption(MILESTONE_AREAS, "Escolha a área do marco"),
    milestoneTitle: optText(120),
  }),
  SAUDE: z.object({ ...base, ...when, healthTags: listOf(HEALTH_TAGS), note }),
  NOTA: z.object({ ...base, ...when, note: text(2000, "Escreva a anotação") }),
} as const;

// ───────── Resultado ─────────

/** Dados prontos para o banco (textos ainda em claro — a action cifra). */
export type LogInput = {
  type: LogType;
  occurredAt: Date;
  mood: number | null;
  intensity: number | null;
  durationMin: number | null;
  triggers: string[];
  helped: string[];
  location: string | null;
  antecedent: string | null;
  behavior: string | null;
  consequence: string | null;
  sleepStart: Date | null;
  sleepEnd: Date | null;
  wakings: number | null;
  sleepQuality: number | null;
  foodStatus: string | null;
  foods: string[];
  healthTags: string[];
  note: string | null;
  /** Só na criação de ALIMENTACAO: alimentos novos para a lista de seletividade. */
  newFoods: string[];
  /** Só em CONQUISTA marcada como marco do desenvolvimento. */
  milestone: { area: string; title: string } | null;
};

export type ParsedLog = { ok: true; childId: string; id?: string; input: LogInput } | { ok: false; error: string };

function emptyInput(type: LogType, occurredAt: Date): LogInput {
  return {
    type,
    occurredAt,
    mood: null,
    intensity: null,
    durationMin: null,
    triggers: [],
    helped: [],
    location: null,
    antecedent: null,
    behavior: null,
    consequence: null,
    sleepStart: null,
    sleepEnd: null,
    wakings: null,
    sleepQuality: null,
    foodStatus: null,
    foods: [],
    healthTags: [],
    note: null,
    newFoods: [],
    milestone: null,
  };
}

const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? "Dados inválidos.";

function moment(date: string, time: string, now: Date): { ok: true; at: Date } | { ok: false; error: string } {
  const at = safeLocalDateTime(date, time);
  if (!at) return { ok: false, error: "Confira a data e a hora." };
  const problem = validateOccurredAt(at, now);
  return problem ? { ok: false, error: problem } : { ok: true, at };
}

/**
 * Lê o formulário de registro (qualquer tipo), valida e devolve os dados
 * prontos para gravar. `type` vem de um campo oculto do formulário.
 */
export function parseLogForm(fd: FormData, now: Date = new Date()): ParsedLog {
  const raw = formObject(fd);
  const type = raw.type;
  if (!isLogType(type)) return { ok: false, error: "Tipo de registro inválido." };

  switch (type) {
    case "HUMOR": {
      const r = LOG_SCHEMAS.HUMOR.safeParse(raw);
      if (!r.success) return { ok: false, error: firstIssue(r.error) };
      const d = r.data;
      const m = moment(d.date, d.time, now);
      if (!m.ok) return m;
      return { ok: true, childId: d.childId, id: d.id, input: { ...emptyInput(type, m.at), mood: d.mood, note: d.note ?? null } };
    }
    case "CRISE": {
      const r = LOG_SCHEMAS.CRISE.safeParse(raw);
      if (!r.success) return { ok: false, error: firstIssue(r.error) };
      const d = r.data;
      const m = moment(d.date, d.time, now);
      if (!m.ok) return m;
      return {
        ok: true,
        childId: d.childId,
        id: d.id,
        input: {
          ...emptyInput(type, m.at),
          intensity: d.intensity,
          durationMin: d.durationMin ?? null,
          location: d.location ?? null,
          triggers: d.triggers,
          helped: d.helped,
          antecedent: d.antecedent ?? null,
          behavior: d.behavior ?? null,
          consequence: d.consequence ?? null,
          note: d.note ?? null,
        },
      };
    }
    case "SONO": {
      const r = LOG_SCHEMAS.SONO.safeParse(raw);
      if (!r.success) return { ok: false, error: firstIssue(r.error) };
      const d = r.data;
      const start = safeLocalDateTime(d.sleepStartDate, d.sleepStartTime);
      const end = safeLocalDateTime(d.sleepEndDate, d.sleepEndTime);
      if (!start || !end) return { ok: false, error: "Confira os dias e horários do sono." };
      const problem = validateSleepRange(start, end, now);
      if (problem) return { ok: false, error: problem };
      return {
        ok: true,
        childId: d.childId,
        id: d.id,
        input: {
          ...emptyInput(type, end),
          sleepStart: start,
          sleepEnd: end,
          wakings: d.wakings ?? null,
          sleepQuality: d.sleepQuality ?? null,
          note: d.note ?? null,
        },
      };
    }
    case "ALIMENTACAO": {
      const r = LOG_SCHEMAS.ALIMENTACAO.safeParse(raw);
      if (!r.success) return { ok: false, error: firstIssue(r.error) };
      const d = r.data;
      const m = moment(d.date, d.time, now);
      if (!m.ok) return m;
      const newFoods = d.tryNew ? parseFoods(d.newFoods, 10) : [];
      if (d.tryNew && newFoods.length === 0) return { ok: false, error: "Escreva qual alimento novo foi experimentado." };
      return {
        ok: true,
        childId: d.childId,
        id: d.id,
        input: {
          ...emptyInput(type, m.at),
          foodStatus: d.foodStatus,
          foods: mergeFoods(parseFoods(d.foods), newFoods),
          newFoods,
          note: d.note ?? null,
        },
      };
    }
    case "CONQUISTA": {
      const r = LOG_SCHEMAS.CONQUISTA.safeParse(raw);
      if (!r.success) return { ok: false, error: firstIssue(r.error) };
      const d = r.data;
      const m = moment(d.date, d.time, now);
      if (!m.ok) return m;
      let milestone: LogInput["milestone"] = null;
      if (d.milestone) {
        if (!d.milestoneArea) return { ok: false, error: "Escolha a área do marco do desenvolvimento." };
        // Sem nome digitado, o título é só a área: o texto da conquista é
        // cifrado e não pode ir para Milestone.title (texto puro).
        milestone = { area: d.milestoneArea, title: d.milestoneTitle || defaultMilestoneTitle(d.milestoneArea) };
      }
      return { ok: true, childId: d.childId, id: d.id, input: { ...emptyInput(type, m.at), note: d.note, milestone } };
    }
    case "SAUDE": {
      const r = LOG_SCHEMAS.SAUDE.safeParse(raw);
      if (!r.success) return { ok: false, error: firstIssue(r.error) };
      const d = r.data;
      if (d.healthTags.length === 0 && !d.note) {
        return { ok: false, error: "Marque o que a criança teve ou escreva uma anotação." };
      }
      const m = moment(d.date, d.time, now);
      if (!m.ok) return m;
      return {
        ok: true,
        childId: d.childId,
        id: d.id,
        input: { ...emptyInput(type, m.at), healthTags: d.healthTags, note: d.note ?? null },
      };
    }
    case "NOTA": {
      const r = LOG_SCHEMAS.NOTA.safeParse(raw);
      if (!r.success) return { ok: false, error: firstIssue(r.error) };
      const d = r.data;
      const m = moment(d.date, d.time, now);
      if (!m.ok) return m;
      return { ok: true, childId: d.childId, id: d.id, input: { ...emptyInput(type, m.at), note: d.note } };
    }
  }
}

// ───────── Outros formulários ─────────

/** Humor em 1 toque (agora). */
export const QUICK_MOOD_SCHEMA = z.object({
  childId: idStr("Criança inválida."),
  mood: reqInt(1, 5, "Escolha um dos rostinhos"),
  voltar: z.enum(["/", "/diario"]).optional().catch(undefined),
});

export const ID_SCHEMA = z.object({ id: idStr() });

export const FOOD_ADD_SCHEMA = z.object({
  childId: idStr("Criança inválida."),
  name: text(40, "Escreva o nome do alimento"),
  status: reqOption(FOOD_ITEM_STATUS, "Escolha se aceita, está experimentando ou recusa"),
  notes: optText(200),
});

export const FOOD_STATUS_SCHEMA = z.object({
  id: idStr(),
  status: reqOption(FOOD_ITEM_STATUS, "Situação inválida"),
});

export const MILESTONE_SCHEMA = z.object({
  childId: idStr("Criança inválida."),
  title: text(120, "Dê um nome ao marco"),
  area: reqOption(MILESTONE_AREAS, "Escolha a área do marco"),
  date: reqDate("Informe quando aconteceu"),
  note: optText(1000),
});
