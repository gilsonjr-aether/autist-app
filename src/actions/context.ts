"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { ACTIVE_CHILD_COOKIE, requireFamily } from "@/lib/access";
import { requireUser } from "@/lib/auth";

/** Troca a criança ativa (validando que pertence à família ativa). */
export async function switchChild(formData: FormData) {
  const ctx = await requireFamily();
  const childId = String(formData.get("childId") ?? "");
  const child = await prisma.child.findFirst({ where: { id: childId, familyId: ctx.family.id, archivedAt: null } });
  if (!child) return;
  const store = await cookies();
  store.set(ACTIVE_CHILD_COOKIE, child.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath("/", "layout");
}

/** Troca a família ativa (quem participa de mais de uma, ex.: terapeuta). */
export async function switchFamily(formData: FormData) {
  const user = await requireUser();
  const familyId = String(formData.get("familyId") ?? "");
  const m = await prisma.membership.findUnique({ where: { userId_familyId: { userId: user.id, familyId } } });
  if (!m) return;
  await prisma.user.update({ where: { id: user.id }, data: { activeFamilyId: familyId } });
  const store = await cookies();
  store.delete(ACTIVE_CHILD_COOKIE);
  revalidatePath("/", "layout");
}
