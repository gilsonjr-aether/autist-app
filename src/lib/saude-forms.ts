/*
 * Validação dos formulários de Saúde (Zod). Puro: sem banco e sem
 * criptografia — as server actions cifram os textos depois.
 * Testado em saude-forms.test.ts.
 */

import { z } from "zod";
import { CONTACT_KINDS, DOC_KINDS, DOSE_STATUS, type Option } from "./constants";
import { checkbox, optDateStr, optText, text } from "./forms";
import { todayKey } from "./dates";
import { MAX_TIMES, normalizeTime, sortTimes } from "./medications";
import { isPlausiblePhone } from "./saude-contacts";

/** Ids (cuid) vindos de formulário: só letras, números, _ e -. */
export const idStr = (msg = "Registro não encontrado.") =>
  z.string({ required_error: msg, invalid_type_error: msg }).trim().regex(/^[A-Za-z0-9_-]{1,64}$/, msg);

const reqOption = (list: readonly Option[], msg: string) =>
  z.string({ required_error: msg }).refine((v) => list.some((o) => o.value === v), msg);

const optOption = (list: readonly Option[], msg = "Opção inválida") => reqOption(list, msg).optional();

const dateKey = (msg: string) => z.string({ required_error: msg }).regex(/^\d{4}-\d{2}-\d{2}$/, msg);

/* ───────────── Medicação ───────────── */

export const medicationSchema = z
  .object({
    childId: idStr("Criança não encontrada."),
    id: idStr().optional(),
    name: text(80, "Informe o nome do remédio"),
    dosage: text(60, "Informe a dose prescrita"),
    times: z
      .array(z.string())
      .default([])
      .refine((list) => list.every((t) => normalizeTime(t) !== null), "Confira os horários (use HH:MM).")
      .transform((list) => sortTimes(list))
      .refine((list) => list.length <= MAX_TIMES, `No máximo ${MAX_TIMES} horários por remédio.`),
    prescriber: optText(80),
    startDate: optDateStr(),
    endDate: optDateStr(),
    notes: optText(2000),
  })
  .refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, {
    message: "O fim do tratamento não pode ser antes do início.",
    path: ["endDate"],
  })
  .refine((d) => !d.startDate || d.startDate >= "2000-01-01", { message: "Confira a data de início.", path: ["startDate"] });

export type MedicationInput = z.infer<typeof medicationSchema>;

/** Botões ✅ Dada / ⏭️ Não foi dada de um horário. */
export const doseSchema = z.object({
  childId: idStr("Criança não encontrada."),
  medicationId: idStr("Remédio não encontrado."),
  day: dateKey("Dia inválido."),
  time: z.string({ required_error: "Horário inválido." }).refine((t) => normalizeTime(t) !== null, "Horário inválido."),
  status: reqOption(DOSE_STATUS, "Escolha se a dose foi dada ou não."),
});

export const undoDoseSchema = doseSchema.omit({ status: true });

/** Ações que só precisam do registro e da criança (excluir, encerrar…). */
export const childItemSchema = z.object({
  childId: idStr("Criança não encontrada."),
  id: idStr(),
});

/* ───────────── Documentos ───────────── */

export const documentSchema = z
  .object({
    childId: idStr("Criança não encontrada."),
    id: idStr().optional(),
    kind: reqOption(DOC_KINDS, "Escolha o tipo de documento"),
    title: optText(100),
    issuer: optText(100),
    issuedAt: optDateStr(),
    expiresAt: optDateStr(),
    location: optText(120),
    notes: optText(2000),
  })
  .refine((d) => !d.issuedAt || d.issuedAt <= todayKey(), {
    message: "A data de emissão não pode ser no futuro.",
    path: ["issuedAt"],
  })
  .refine((d) => !d.issuedAt || !d.expiresAt || d.expiresAt >= d.issuedAt, {
    message: "A validade não pode ser antes da emissão.",
    path: ["expiresAt"],
  })
  .refine((d) => !d.issuedAt || d.issuedAt >= "1990-01-01", { message: "Confira a data de emissão.", path: ["issuedAt"] })
  .refine((d) => !d.expiresAt || d.expiresAt <= "2100-12-31", { message: "Confira a data de validade.", path: ["expiresAt"] });

export type DocumentInput = z.infer<typeof documentSchema>;

/* ───────────── Equipe ───────────── */

/** Valor do <select> "Para quem" quando o contato é de toda a família. */
export const FAMILY_CONTACT = "familia";

export const contactSchema = z.object({
  id: idStr().optional(),
  name: text(80, "Informe o nome"),
  kind: reqOption(CONTACT_KINDS, "Escolha o tipo de contato"),
  childId: z
    .string()
    .optional()
    .transform((v) => (v && v !== FAMILY_CONTACT ? v : undefined))
    .pipe(idStr("Criança não encontrada.").optional()),
  phone: optText(30).refine((v) => !v || isPlausiblePhone(v), "Confira o telefone (com DDD)."),
  email: optText(120).refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Confira o e-mail."),
  address: optText(200),
  notes: optText(2000),
  isEmergency: checkbox(),
});

export type ContactInput = z.infer<typeof contactSchema>;

/* ───────────── Perguntas ───────────── */

export const questionSchema = z.object({
  childId: idStr("Criança não encontrada."),
  text: text(1000, "Escreva a pergunta"),
  forKind: optOption(CONTACT_KINDS),
});

export const answerSchema = z.object({
  childId: idStr("Criança não encontrada."),
  id: idStr("Pergunta não encontrada."),
  answer: optText(2000),
});
