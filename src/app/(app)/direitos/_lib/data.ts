import "server-only";
import { prisma } from "@/lib/db";
import { decryptOpt } from "@/lib/crypto";
import { COMMUNICATION, optionOf } from "@/lib/constants";
import { ageInMonths, ageLabel, formatDate } from "@/lib/dates";
import { emptyLetterData, formatLongDate, type LetterData, type LetterTemplate } from "@/lib/content/letters";
import type { ChildRow, FamilyContext } from "@/lib/access";
import { callName } from "@/lib/crianca-profile";

/*
 * Leituras do módulo Direitos. Sempre recebem a criança JÁ validada pela
 * família (getActiveChild/requireChild) e filtram por childId.
 */

/** Nome curto para os textos: apelido ou primeiro nome. */
export { callName as childCallName } from "@/lib/crianca-profile";

/** Situação de cada direito da criança (só chave e status — sem anotações). */
export async function loadRightStatuses(childId: string): Promise<{ rightKey: string; status: string }[]> {
  return prisma.rightProgress.findMany({
    where: { childId },
    select: { rightKey: true, status: true },
  });
}

/** Acompanhamento de um direito, com anotações decifradas só quando pedido. */
export async function loadRightProgress(childId: string, rightKey: string, withNotes: boolean) {
  const row = await prisma.rightProgress.findUnique({
    where: { childId_rightKey: { childId, rightKey } },
    select: { status: true, protocol: true, notes: true, updatedAt: true },
  });
  if (!row) return null;
  return {
    status: row.status,
    protocol: withNotes ? row.protocol : null,
    notes: withNotes ? decryptOpt(row.notes) : null,
    updatedAt: row.updatedAt,
  };
}

/**
 * Dados do modelo de documento. Só decifra a ficha e o plano de saúde
 * quando o modelo usa. Quem só visualiza (VIEWER) recebe o modelo em
 * branco: os modelos são para a família responsável assinar.
 */
export function letterDataFor(
  ctx: FamilyContext,
  child: ChildRow | null,
  letter: LetterTemplate,
  now: Date = new Date()
): LetterData {
  if (!ctx.canEdit) return emptyLetterData("", now);
  if (!child) return emptyLetterData(ctx.user.name, now);
  const profile = letter.usesProfile;
  return {
    childName: child.name,
    childShortName: callName(child),
    birthDate: child.birthDate ? formatDate(child.birthDate) : null,
    // sem idade para data futura ou bebê com menos de 1 mês ("0 meses" soaria estranho na carta)
    age: child.birthDate && child.birthDate <= now && ageInMonths(child.birthDate, now) >= 1 ? ageLabel(child.birthDate, now) : null,
    school: child.school,
    schoolGrade: child.schoolGrade,
    parentName: ctx.user.name,
    todayLong: formatLongDate(now),
    diagnosisStatus: child.diagnosisStatus,
    communication: optionOf(COMMUNICATION, child.communication)?.label ?? null,
    healthPlan: letter.usesHealthPlan ? decryptOpt(child.healthPlan) : null,
    likes: profile ? decryptOpt(child.likes) : null,
    dislikes: profile ? decryptOpt(child.dislikes) : null,
    sensory: profile ? decryptOpt(child.sensory) : null,
    calming: profile ? decryptOpt(child.calming) : null,
    communicationTips: profile ? decryptOpt(child.communicationTips) : null,
    allergies: profile ? decryptOpt(child.allergies) : null,
  };
}

/** Campos da ficha que, se preenchidos, completariam o modelo automaticamente. */
export function missingForLetter(letter: LetterTemplate, data: LetterData): string[] {
  const missing: string[] = [];
  if (!data.birthDate) missing.push("data de nascimento");
  const usesSchool = letter.key === "escola-pei-apoio" || letter.key === "carta-apresentacao-escola";
  if (usesSchool && !data.school) missing.push("escola");
  if (usesSchool && !data.schoolGrade) missing.push("turma ou ano");
  if (letter.usesHealthPlan && !data.healthPlan) missing.push("plano de saúde e carteirinha");
  if (letter.usesProfile) {
    if (!data.calming) missing.push("o que acalma");
    if (!data.dislikes) missing.push("o que incomoda");
    if (letter.key === "carta-apresentacao-escola") {
      if (!data.likes) missing.push("do que gosta");
      if (!data.communication && !data.communicationTips) missing.push("como se comunica");
    }
  }
  return missing;
}
