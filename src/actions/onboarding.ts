"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ACTIVE_CHILD_COOKIE, type ActionState } from "@/lib/access";
import { parseLocalDate } from "@/lib/dates";
import { CHILD_EMOJIS, DIAGNOSIS_STATUS, RELATIONS } from "@/lib/constants";
import { optDateStr, oneOf, parseForm, text } from "@/lib/forms";
import { audit } from "@/lib/audit";
import { randomToken } from "@/lib/crypto";

const schema = z.object({
  relation: oneOf(RELATIONS),
  childName: text(60, "Informe o nome da criança"),
  birthDate: optDateStr(),
  diagnosisStatus: oneOf(DIAGNOSIS_STATUS),
  emoji: z.string().refine((v) => (CHILD_EMOJIS as readonly string[]).includes(v)).default("🧩"),
  // LGPD art. 14: consentimento específico e em destaque de quem é responsável legal pela criança.
  guardianConsent: z.literal("on", { errorMap: () => ({ message: "Para cadastrar a criança, confirme que você é responsável legal por ela." }) }),
});

/** Primeiro acesso: cria a família, a primeira criança e a pessoa como responsável principal. */
export async function createFamilyAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const existing = await prisma.membership.findFirst({ where: { userId: user.id } });
  if (existing) redirect("/");

  const parsed = parseForm(schema, formData);
  if (!parsed.ok) return { error: parsed.error };
  const d = parsed.data;
  const birth = d.birthDate ? parseLocalDate(d.birthDate) : null;
  if (birth && (birth > new Date() || birth.getUTCFullYear() < 1990)) return { error: "Confira a data de nascimento." };

  const { family, child } = await prisma.$transaction(async (tx) => {
    const family = await tx.family.create({
      // token forte para o link público do calendário (o cuid padrão é previsível)
      data: { name: `Família de ${d.childName.split(" ")[0]}`, calendarToken: randomToken(24) },
    });
    await tx.membership.create({ data: { userId: user.id, familyId: family.id, role: "OWNER", relation: d.relation } });
    const child = await tx.child.create({
      data: { familyId: family.id, name: d.childName, birthDate: birth, diagnosisStatus: d.diagnosisStatus, emoji: d.emoji },
    });
    await tx.user.update({ where: { id: user.id }, data: { activeFamilyId: family.id } });
    return { family, child };
  });
  const store = await cookies();
  store.set(ACTIVE_CHILD_COOKIE, child.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  await audit({ user, family }, "CREATE", "Family", family.id, "Família criada no primeiro acesso");
  redirect("/boas-vindas/codigo");
}
