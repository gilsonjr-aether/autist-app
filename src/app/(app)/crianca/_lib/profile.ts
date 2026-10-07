import "server-only";
import { decryptOpt } from "@/lib/crypto";
import { toLocalDateInput } from "@/lib/dates";
import { PROFILE_FIELDS, type ProfileFieldKey } from "@/lib/crianca-profile";
import type { ChildRow } from "@/lib/access";
import type { ChildFormValues } from "@/components/crianca/child-form";

/** Textos da ficha decifrados ("" quando vazio). */
export function decryptProfile(child: ChildRow): Record<ProfileFieldKey, string> {
  const out = {} as Record<ProfileFieldKey, string>;
  for (const f of PROFILE_FIELDS) out[f.key] = decryptOpt(child[f.key]) ?? "";
  return out;
}

/** Valores do formulário de edição a partir da criança salva. */
export function childFormValues(child: ChildRow): ChildFormValues {
  return {
    name: child.name,
    nickname: child.nickname ?? "",
    birthDate: child.birthDate ? toLocalDateInput(child.birthDate) : "",
    emoji: child.emoji,
    color: child.color,
    diagnosisStatus: child.diagnosisStatus,
    diagnosisDate: child.diagnosisDate ? toLocalDateInput(child.diagnosisDate) : "",
    supportLevel: child.supportLevel ?? "",
    communication: child.communication ?? "",
    school: child.school ?? "",
    schoolGrade: child.schoolGrade ?? "",
    ...decryptProfile(child),
  };
}
