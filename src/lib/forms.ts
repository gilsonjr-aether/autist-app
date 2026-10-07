import { z } from "zod";

/*
 * Ajudantes para ler FormData em server actions com Zod.
 * Campos vazios viram undefined, para que `.optional()` funcione.
 */

export function formObject(fd: FormData): Record<string, string | string[] | undefined> {
  const out: Record<string, string | string[] | undefined> = {};
  for (const key of new Set(fd.keys())) {
    const all = fd.getAll(key).filter((v): v is string => typeof v === "string");
    if (key.endsWith("[]")) {
      out[key.slice(0, -2)] = all.map((v) => v.trim()).filter(Boolean);
    } else {
      const v = all[0]?.trim();
      out[key] = v === "" ? undefined : v;
    }
  }
  return out;
}

/**
 * Faz o parse e devolve os dados ou a primeira mensagem de erro em português.
 *   const p = parseForm(schema, formData);
 *   if (!p.ok) return { error: p.error };
 *   p.data…
 */
export function parseForm<T extends z.ZodTypeAny>(
  schema: T,
  fd: FormData
): { ok: true; data: z.infer<T> } | { ok: false; error: string } {
  const r = schema.safeParse(formObject(fd));
  if (r.success) return { ok: true, data: r.data };
  return { ok: false, error: r.error.issues[0]?.message ?? "Dados inválidos." };
}

export const text = (max = 200, msg = "Campo obrigatório") =>
  z.string({ required_error: msg }).trim().min(1, msg).max(max, `Máximo de ${max} caracteres`);

export const optText = (max = 2000) =>
  z.string().trim().max(max, `Máximo de ${max} caracteres`).optional();

/** "YYYY-MM-DD" que existe de verdade no calendário (recusa 31/02, mês 13…). */
export function isRealDate(v: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 1900 || y > 2100) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

export const dateStr = (msg = "Informe a data") =>
  z.string({ required_error: msg }).regex(/^\d{4}-\d{2}-\d{2}$/, msg).refine(isRealDate, "Data inválida");

export const optDateStr = () => z.string().refine(isRealDate, "Data inválida").optional();

export const timeStr = () => z.string().regex(/^\d{2}:\d{2}$/, "Hora inválida");

export const optInt = (min: number, max: number) => z.coerce.number().int().min(min).max(max).optional();

export const checkbox = () =>
  z
    .union([z.literal("on"), z.literal("true"), z.literal("1"), z.undefined()])
    .transform((v) => v !== undefined);

export const oneOf = <T extends readonly { value: string }[]>(list: T, msg = "Opção inválida") =>
  z.string().refine((v) => list.some((o) => o.value === v), msg);

export const listOf = <T extends readonly { value: string }[]>(list: T) =>
  z.array(z.string()).default([]).transform((arr) => arr.filter((v) => list.some((o) => o.value === v)));
