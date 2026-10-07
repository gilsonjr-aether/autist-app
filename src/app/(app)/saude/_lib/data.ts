import "server-only";
import { prisma } from "@/lib/db";

/*
 * Consultas da Saúde. O childId/familyId vem SEMPRE de requireActiveChild()/
 * requireFamily() — nunca de formulário ou URL. Ids de URL são validados
 * antes de ir ao banco e buscados junto com a criança/família.
 */

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

export function isSafeId(id: string): boolean {
  return ID_RE.test(id);
}

/* ───────────── Medicações ───────────── */

export async function loadMedications(childId: string) {
  return prisma.medication.findMany({
    where: { childId },
    orderBy: [{ active: "desc" }, { name: "asc" }],
    take: 200,
  });
}

export type MedicationRow = Awaited<ReturnType<typeof loadMedications>>[number];

export async function loadMedication(childId: string, id: string) {
  if (!isSafeId(id)) return null;
  return prisma.medication.findFirst({ where: { id, childId } });
}

/** Doses destes remédios em [from, to). Filtra também pela criança. */
export async function loadDoses(childId: string, medicationIds: string[], from: Date, to: Date) {
  if (medicationIds.length === 0) return [];
  return prisma.medicationDose.findMany({
    where: {
      medicationId: { in: medicationIds },
      medication: { childId },
      scheduledAt: { gte: from, lt: to },
    },
    select: { medicationId: true, scheduledAt: true, status: true, givenAt: true, authorId: true },
    orderBy: { scheduledAt: "asc" },
    take: 5000,
  });
}

export type DoseRow = Awaited<ReturnType<typeof loadDoses>>[number];

/** Primeiro nome de quem marcou cada dose (só membros da família). */
export async function loadMemberNames(familyId: string): Promise<Map<string, string>> {
  const rows = await prisma.membership.findMany({
    where: { familyId },
    select: { userId: true, user: { select: { name: true } } },
  });
  return new Map(rows.map((r) => [r.userId, r.user.name.trim().split(/\s+/)[0] ?? ""]));
}

/* ───────────── Documentos ───────────── */

export async function loadDocuments(childId: string) {
  return prisma.childDocument.findMany({ where: { childId }, orderBy: { createdAt: "desc" }, take: 300 });
}

export type DocumentRow = Awaited<ReturnType<typeof loadDocuments>>[number];

export async function loadDocument(childId: string, id: string) {
  if (!isSafeId(id)) return null;
  return prisma.childDocument.findFirst({ where: { id, childId } });
}

/* ───────────── Equipe ───────────── */

export async function loadContacts(familyId: string) {
  return prisma.contact.findMany({ where: { familyId }, orderBy: { name: "asc" }, take: 500 });
}

export type ContactRow = Awaited<ReturnType<typeof loadContacts>>[number];

export async function loadContact(familyId: string, id: string) {
  if (!isSafeId(id)) return null;
  return prisma.contact.findFirst({ where: { id, familyId } });
}

/* ───────────── Perguntas ───────────── */

export async function loadQuestions(childId: string) {
  return prisma.question.findMany({
    where: { childId },
    orderBy: [{ createdAt: "asc" }],
    take: 500,
  });
}

/** As primeiras perguntas ainda sem resposta (mais antigas primeiro). */
export async function loadPendingQuestions(childId: string, take: number) {
  return prisma.question.findMany({
    where: { childId, answeredAt: null },
    orderBy: { createdAt: "asc" },
    take,
  });
}

export async function countPendingQuestions(childId: string) {
  return prisma.question.count({ where: { childId, answeredAt: null } });
}
