/*
 * Formulário de acompanhamento de um direito (RightProgress): validação
 * pura, sem banco e sem criptografia — a server action cifra as anotações.
 * Testado em progress-form.test.ts.
 */

import { z } from "zod";
import { RIGHT_STATUS, labelOf } from "@/lib/constants";
import { optText } from "@/lib/forms";
import { isRightKey, isRightStatus, type RightStatusValue } from "./rights";

export const PROTOCOL_MAX = 80;
export const RIGHT_NOTES_MAX = 2000;

export const rightProgressSchema = z.object({
  childId: z
    .string({ required_error: "Cadastre a criança antes de acompanhar os pedidos." })
    .trim()
    .min(1, "Cadastre a criança antes de acompanhar os pedidos.")
    .max(64, "Criança inválida."),
  rightKey: z
    .string({ required_error: "Direito não encontrado." })
    .refine((v) => isRightKey(v), "Direito não encontrado."),
  status: z
    .string({ required_error: "Escolha a situação do pedido." })
    .refine((v): v is RightStatusValue => isRightStatus(v), "Escolha a situação do pedido."),
  protocol: optText(PROTOCOL_MAX),
  notes: optText(RIGHT_NOTES_MAX),
});

export type RightProgressInput = z.infer<typeof rightProgressSchema>;

/**
 * "Não iniciado" sem protocolo e sem anotações é o mesmo que não ter
 * acompanhamento: a action apaga o registro em vez de guardar vazio.
 */
export function isEmptyProgress(d: Pick<RightProgressInput, "status" | "protocol" | "notes">): boolean {
  return d.status === "NAO_INICIADO" && !d.protocol?.trim() && !d.notes?.trim();
}

/** Mensagem de sucesso mostrada abaixo do formulário. */
export function progressSavedMessage(status: string, childName: string, cleared: boolean): string {
  if (cleared) return `Pronto. O acompanhamento de ${childName} voltou para “Não iniciado”.`;
  if (status === "CONCLUIDO") return `Que bom! Ficou registrado que ${childName} conseguiu. 💙`;
  if (status === "NEGADO")
    return "Salvo. Negativas podem ser revertidas: veja abaixo o que fazer e lembre-se da Defensoria Pública.";
  return `Salvo como “${labelOf(RIGHT_STATUS, status)}”.`;
}
