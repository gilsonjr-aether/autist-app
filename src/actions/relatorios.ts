"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { AccessError, actionError, requireChild, requireFamily } from "@/lib/access";
import { audit } from "@/lib/audit";
import { randomToken, sha256 } from "@/lib/crypto";
import { addDays } from "@/lib/dates";
import { dateStr, parseForm, text } from "@/lib/forms";
import { buildOrigin } from "@/lib/agenda-view";
import { generateReportSummary, isAiConfigured } from "@/lib/ai";
import { loadPeopleNames, loadReportData } from "@/lib/report";
import {
  AI_DAILY_LIMIT,
  AI_OWNER_ONLY_MESSAGE,
  AI_WINDOW_MS,
  MAX_ACTIVE_SHARE_LINKS,
  SHARE_PERIODS,
  SHARE_VALIDITY,
  aiInputFromReport,
  buildAiPayload,
  makeNameScrubber,
  resolveReportRange,
} from "@/lib/report-utils";

/*
 * Relatórios: resumo com IA (só a responsável principal, OWNER, com o
 * consentimento dela) e links de leitura para a equipe (criar/cancelar exige
 * EDITOR). Nada de conteúdo do relatório vai para auditoria, logs ou URLs.
 */

const SHARE_PATH = "/relatorios/compartilhar";

const idStr = (msg = "Registro inválido.") =>
  z.string({ required_error: msg, invalid_type_error: msg }).min(1, msg).max(64, msg).regex(/^[A-Za-z0-9_-]+$/, msg);

const choice = (list: readonly { value: string }[], msg: string) =>
  z
    .string({ required_error: msg, invalid_type_error: msg })
    .refine((v) => list.some((o) => o.value === v), msg)
    .transform(Number);

// ───────────────────────── Resumo com IA ─────────────────────────

export type AiSummaryState = { error?: string; text?: string; remaining?: number } | undefined;

const aiSchema = z.object({
  childId: idStr("Criança não encontrada."),
  de: dateStr("Período inválido."),
  ate: dateStr("Período inválido."),
});

/** Gera o resumo do período com IA. Não grava o texto em lugar nenhum. */
export async function generateAiSummary(_prev: AiSummaryState, fd: FormData): Promise<AiSummaryState> {
  try {
    if (!isAiConfigured()) return { error: "O resumo com IA não está disponível neste momento." };
    const p = parseForm(aiSchema, fd);
    if (!p.ok) return { error: p.error };
    const { ctx, child } = await requireChild(p.data.childId);
    // Dado de saúde de criança só sai com o consentimento de quem responde por
    // ela (LGPD art. 11 e 14): só a responsável principal (OWNER) gera o resumo,
    // e vale o consentimento dela. Terapeuta, professora (VIEWER) ou quem
    // registra (EDITOR) não enviam nada, mesmo com a opção ligada na própria conta.
    if (ctx.role !== "OWNER") {
      return { error: AI_OWNER_ONLY_MESSAGE };
    }
    if (!ctx.user.aiConsent) {
      return { error: "Para usar o resumo com IA, ative essa opção em Segurança e privacidade." };
    }

    const used = await prisma.auditLog.count({
      where: { userId: ctx.user.id, action: "AI_SUMMARY", createdAt: { gte: new Date(Date.now() - AI_WINDOW_MS) } },
    });
    if (used >= AI_DAILY_LIMIT) {
      return { error: `Você já gerou ${AI_DAILY_LIMIT} resumos nas últimas 24 horas. Amanhã dá para gerar de novo.`, remaining: 0 };
    }

    const { range } = resolveReportRange(p.data.de, p.data.ate);
    const [data, names] = await Promise.all([loadReportData(child.id, range.from, range.to), loadPeopleNames(ctx.family.id)]);
    if (data.patterns.totals.logs === 0) {
      return { error: "Não há registros do diário neste período para resumir. Escolha um período maior." };
    }

    // Tira nomes da criança, dos irmãos, da família e da equipe (sem ligar para acentos).
    const payload = buildAiPayload(aiInputFromReport(data), makeNameScrubber(child, names.people, names.children));
    const result = await generateReportSummary(payload);
    if (!result.ok) return { error: result.error };

    await audit(ctx, "AI_SUMMARY", "Child", child.id, "Resumo com IA gerado");
    return { text: result.text, remaining: Math.max(0, AI_DAILY_LIMIT - used - 1) };
  } catch (e) {
    if (e instanceof AccessError) return { error: e.message };
    actionError(e); // re-lança redirect do Next; registra o resto (sem conteúdo do relatório)
    return { error: "Não foi possível gerar o resumo agora. Tente de novo em instantes." };
  }
}

// ───────────────────────── Links compartilhados ─────────────────────────

export type ShareLinkState =
  | { error?: string; url?: string; label?: string; periodDays?: number; expiresAt?: string; createdAt?: string }
  | undefined;

const shareSchema = z.object({
  childId: idStr("Criança não encontrada."),
  label: text(60, "Escreva para quem é o link (ex.: Dra. Ana – neuro)"),
  periodDays: choice(SHARE_PERIODS, "Escolha quantos dias de registros o link mostra"),
  validDays: choice(SHARE_VALIDITY, "Escolha por quanto tempo o link vai funcionar"),
});

/** Cria um link de leitura. O endereço completo só é mostrado agora, uma vez. */
export async function createShareLink(_prev: ShareLinkState, fd: FormData): Promise<ShareLinkState> {
  try {
    const p = parseForm(shareSchema, fd);
    if (!p.ok) return { error: p.error };
    const { ctx, child } = await requireChild(p.data.childId, "EDITOR");
    if (child.archivedAt) return { error: "Esta criança está arquivada. Reative o cadastro para compartilhar." };

    const now = new Date();
    const active = await prisma.shareLink.count({
      where: { childId: child.id, revokedAt: null, expiresAt: { gt: now } },
    });
    if (active >= MAX_ACTIVE_SHARE_LINKS) {
      return { error: `Já existem ${MAX_ACTIVE_SHARE_LINKS} links ativos. Cancele algum que não usa mais para criar outro.` };
    }

    const h = await headers();
    const origin = buildOrigin(h.get("x-forwarded-proto"), h.get("host") ?? h.get("x-forwarded-host"));
    if (!origin) return { error: "Não foi possível montar o endereço do link agora. Recarregue a página e tente de novo." };

    const token = randomToken();
    const expiresAt = addDays(now, p.data.validDays);
    const row = await prisma.shareLink.create({
      data: {
        childId: child.id,
        tokenHash: sha256(token),
        label: p.data.label,
        periodDays: p.data.periodDays,
        createdById: ctx.user.id,
        expiresAt,
      },
      select: { id: true, createdAt: true },
    });
    await audit(
      ctx,
      "SHARE",
      "ShareLink",
      row.id,
      `Link do relatório criado (${p.data.periodDays} dias de registros, vale ${p.data.validDays} dias)`
    );
    revalidatePath(SHARE_PATH);
    revalidatePath("/relatorios");
    return {
      url: `${origin}/r/${token}`,
      label: p.data.label,
      periodDays: p.data.periodDays,
      expiresAt: expiresAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
    };
  } catch (e) {
    return actionError(e);
  }
}

const idOnly = z.object({ id: idStr() });

/** Cancela um link: quem abrir depois vê que ele não está mais disponível. */
export async function revokeShareLink(fd: FormData): Promise<void> {
  let target = `${SHARE_PATH}?cancelado=1`;
  try {
    const p = parseForm(idOnly, fd);
    if (!p.ok) {
      target = `${SHARE_PATH}?erro=1`;
    } else {
      const ctx = await requireFamily("EDITOR");
      const link = await prisma.shareLink.findFirst({
        where: { id: p.data.id, child: { familyId: ctx.family.id } },
        select: { id: true, revokedAt: true },
      });
      if (!link) {
        target = `${SHARE_PATH}?erro=1`;
      } else if (!link.revokedAt) {
        await prisma.shareLink.update({ where: { id: link.id }, data: { revokedAt: new Date() } });
        await audit(ctx, "SHARE", "ShareLink", link.id, "Link do relatório cancelado");
        revalidatePath(SHARE_PATH);
        revalidatePath("/relatorios");
      }
    }
  } catch (e) {
    if (e instanceof AccessError) {
      target = `${SHARE_PATH}?erro=permissao`;
    } else {
      actionError(e); // re-lança redirect do Next; registra o resto
      target = `${SHARE_PATH}?erro=1`;
    }
  }
  redirect(target);
}
