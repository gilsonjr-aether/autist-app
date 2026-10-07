import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseLocalDateTime } from "./dates";
import { computePatterns } from "./patterns";
import { sha256 } from "./crypto";
import type { ReportData } from "./report-utils";

/*
 * Server actions de Relatórios com banco, acesso e IA simulados: consentimento
 * e limite do resumo com IA, nada de nome no texto enviado, links que guardam
 * só o hash e cancelamento restrito à família.
 */

const m = vi.hoisted(() => {
  class AccessError extends Error {}
  const ctx = {
    user: { id: "u1", aiConsent: true },
    family: { id: "fam1", name: "Família", calendarToken: "x" },
    role: "OWNER",
    canEdit: true,
    isOwner: true,
    families: [],
  };
  const child = { id: "c1", familyId: "fam1", name: "Lucas Andrade", nickname: "Luquinha", archivedAt: null as Date | null };
  return {
    AccessError,
    ctx,
    child,
    requireFamily: vi.fn(async (_min?: string) => ctx),
    requireChild: vi.fn(async (childId: string, _min?: string) => {
      if (childId !== "c1") throw new AccessError("Criança não encontrada nesta família.");
      return { ctx, child };
    }),
    prisma: {
      auditLog: { count: vi.fn() },
      shareLink: { count: vi.fn(), create: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
    },
    audit: vi.fn(),
    revalidatePath: vi.fn(),
    redirect: vi.fn((url: string) => {
      const e = new Error("NEXT_REDIRECT") as Error & { digest: string };
      e.digest = `NEXT_REDIRECT;replace;${url};307;`;
      throw e;
    }),
    headers: vi.fn(async () => new Headers({ host: "app.caminhoazul.com.br", "x-forwarded-proto": "https" })),
    isAiConfigured: vi.fn(() => true),
    generateReportSummary: vi.fn(),
    loadReportData: vi.fn(),
    loadPeopleNames: vi.fn(async () => ({
      people: ["Dra. Beatriz Costa"],
      children: [
        { name: "Lucas Andrade", nickname: "Luquinha" },
        { name: "Sofia Andrade", nickname: "Sofi" },
      ],
    })),
  };
});

vi.mock("@/lib/access", () => ({
  AccessError: m.AccessError,
  requireFamily: m.requireFamily,
  requireChild: m.requireChild,
  actionError: (e: unknown) => {
    if (e instanceof m.AccessError) return { error: e.message };
    if (e && typeof e === "object" && "digest" in e) throw e;
    return { error: "Não foi possível salvar agora. Tente de novo em instantes." };
  },
}));
vi.mock("@/lib/db", () => ({ prisma: m.prisma }));
vi.mock("@/lib/audit", () => ({ audit: m.audit }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
vi.mock("next/headers", () => ({ headers: m.headers }));
vi.mock("@/lib/ai", () => ({ isAiConfigured: m.isAiConfigured, generateReportSummary: m.generateReportSummary }));
vi.mock("@/lib/report", () => ({ loadReportData: m.loadReportData, loadPeopleNames: m.loadPeopleNames }));

import { createShareLink, generateAiSummary, revokeShareLink } from "@/actions/relatorios";

function form(values: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

async function redirectOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    return String((e as { digest?: string }).digest).split(";")[2];
  }
  throw new Error("esperava redirect");
}

function fakeReport(withLogs = true): ReportData {
  const from = parseLocalDateTime("2026-09-08", "00:00");
  const to = parseLocalDateTime("2026-10-08", "00:00");
  const at = parseLocalDateTime("2026-10-02", "18:00");
  const logs = withLogs ? [{ type: "CRISE", occurredAt: at, intensity: 2, triggers: ["BARULHO"], helped: [], location: "CASA" }] : [];
  return {
    generatedAt: new Date(),
    from,
    to,
    lastDay: parseLocalDateTime("2026-10-07", "00:00"),
    days: 30,
    child: {
      name: "Lucas Andrade",
      callName: "Luquinha",
      emoji: "🦖",
      ageText: "6 anos",
      ageYears: 6,
      diagnosisLabel: "Diagnóstico de TEA",
      diagnosisSince: null,
      supportLevelLabel: null,
      communicationLabel: null,
    },
    patterns: computePatterns(logs, from, to),
    crises: withLogs
      ? [
          {
            id: "cr1",
            at,
            intensity: 2,
            durationMin: 15,
            location: "CASA",
            triggers: ["BARULHO"],
            helped: [],
            antecedent: "Luquinha ouviu a Dra. Beatriz falar alto",
            behavior: "Lucas Andrade chorou",
            consequence: null,
            note: "anotação geral que não vai para a IA",
          },
        ]
      : [],
    crisesTotal: withLogs ? 1 : 0,
    sleep: [],
    food: { logs: 0, status: { BEM: 0, POUCO: 0, RECUSOU: 0 }, eaten: [], accepted: [], trying: [], refused: [] },
    health: [],
    medications: [],
    adherence: { expected: 0, given: 0, skipped: 0, unmarked: 0, pct: null },
    therapies: [],
    absences: [],
    conquests: [],
    questions: [],
    notes: [],
    notesTotal: 0,
  };
}

const aiForm = () => form({ childId: "c1", de: "2026-09-08", ate: "2026-10-07" });

beforeEach(() => {
  vi.clearAllMocks();
  m.ctx.role = "OWNER";
  m.ctx.canEdit = true;
  m.ctx.isOwner = true;
  m.ctx.user.aiConsent = true;
  m.child.archivedAt = null;
  m.isAiConfigured.mockReturnValue(true);
  m.prisma.auditLog.count.mockResolvedValue(3);
  m.loadReportData.mockResolvedValue(fakeReport());
  m.generateReportSummary.mockResolvedValue({ ok: true, text: "## Visão geral\nResumo." });
});

describe("generateAiSummary", () => {
  it("gera o resumo sem nomes, registra auditoria e devolve quantos restam", async () => {
    const r = await generateAiSummary(undefined, aiForm());
    expect(r).toEqual({ text: "## Visão geral\nResumo.", remaining: 6 });
    expect(m.requireChild).toHaveBeenCalledWith("c1");
    const payload: string = m.generateReportSummary.mock.calls[0][0];
    expect(payload).not.toMatch(/Lucas|Luquinha|Andrade|Beatriz/);
    expect(payload).toContain("A criança ouviu a Dra. [nome] falar alto");
    expect(payload).not.toContain("anotação geral");
    expect(m.audit).toHaveBeenCalledWith(m.ctx, "AI_SUMMARY", "Child", "c1", "Resumo com IA gerado");
    expect(m.prisma.auditLog.count.mock.calls[0][0].where).toMatchObject({ userId: "u1", action: "AI_SUMMARY" });
  });

  it("só a responsável principal (OWNER) gera, mesmo que VIEWER/EDITOR tenham ligado a opção", async () => {
    for (const role of ["VIEWER", "EDITOR"]) {
      m.ctx.role = role;
      m.ctx.isOwner = false;
      m.ctx.canEdit = role === "EDITOR";
      m.ctx.user.aiConsent = true;
      const r = await generateAiSummary(undefined, aiForm());
      expect(r?.error).toMatch(/só a responsável principal/);
    }
    expect(m.loadReportData).not.toHaveBeenCalled();
    expect(m.loadPeopleNames).not.toHaveBeenCalled();
    expect(m.generateReportSummary).not.toHaveBeenCalled();
    expect(m.audit).not.toHaveBeenCalled();
  });

  it("vale o consentimento da responsável principal", async () => {
    m.ctx.user.aiConsent = false;
    expect((await generateAiSummary(undefined, aiForm()))?.error).toMatch(/Segurança e privacidade/);
    expect(m.generateReportSummary).not.toHaveBeenCalled();
  });

  it("tira do texto os nomes dos irmãos, da família e da equipe, com ou sem acento", async () => {
    const report = fakeReport();
    report.crises[0].antecedent = "A Sofi pegou o tablet e a Dra. Beatriz chegou";
    report.crises[0].behavior = "Lucas chorou com a SOFIA";
    report.crises[0].consequence = "luquinha e sofia dormiram";
    m.loadReportData.mockResolvedValue(report);
    await generateAiSummary(undefined, aiForm());
    expect(m.loadPeopleNames).toHaveBeenCalledWith("fam1");
    const payload: string = m.generateReportSummary.mock.calls[0][0];
    expect(payload).not.toMatch(/sofi|sofia|lucas|luquinha|beatriz|andrade/i);
    expect(payload).toContain("A [nome] pegou o tablet e a Dra. [nome] chegou");
    expect(payload).toContain("A criança chorou com a [nome]");
  });

  it("exige consentimento e chave configurada", async () => {
    m.ctx.user.aiConsent = false;
    expect((await generateAiSummary(undefined, aiForm()))?.error).toMatch(/Segurança e privacidade/);
    m.ctx.user.aiConsent = true;
    m.isAiConfigured.mockReturnValue(false);
    expect((await generateAiSummary(undefined, aiForm()))?.error).toMatch(/não está disponível/);
    expect(m.generateReportSummary).not.toHaveBeenCalled();
  });

  it("respeita o limite de 10 resumos em 24 horas", async () => {
    m.prisma.auditLog.count.mockResolvedValue(10);
    const r = await generateAiSummary(undefined, aiForm());
    expect(r).toMatchObject({ remaining: 0 });
    expect(r?.error).toMatch(/10 resumos/);
    expect(m.generateReportSummary).not.toHaveBeenCalled();
  });

  it("sem registros no período não chama a IA", async () => {
    m.loadReportData.mockResolvedValue(fakeReport(false));
    expect((await generateAiSummary(undefined, aiForm()))?.error).toMatch(/Não há registros/);
    expect(m.generateReportSummary).not.toHaveBeenCalled();
  });

  it("erro da IA vira mensagem e não conta no limite", async () => {
    m.generateReportSummary.mockResolvedValue({ ok: false, error: "Muita gente usando o resumo agora." });
    expect(await generateAiSummary(undefined, aiForm())).toEqual({ error: "Muita gente usando o resumo agora." });
    expect(m.audit).not.toHaveBeenCalled();
  });

  it("criança de outra família é recusada", async () => {
    const r = await generateAiSummary(undefined, form({ childId: "outra", de: "2026-09-08", ate: "2026-10-07" }));
    expect(r?.error).toMatch(/não encontrada/);
    expect(m.loadReportData).not.toHaveBeenCalled();
  });
});

describe("createShareLink", () => {
  const valid = { childId: "c1", label: "Dra. Ana – neuro", periodDays: "30", validDays: "7" };

  beforeEach(() => {
    m.prisma.shareLink.count.mockResolvedValue(0);
    m.prisma.shareLink.create.mockResolvedValue({ id: "sl1", createdAt: new Date() });
  });

  it("exige EDITOR, guarda só o hash e mostra a URL uma vez", async () => {
    const r = await createShareLink(undefined, form(valid));
    expect(m.requireChild).toHaveBeenCalledWith("c1", "EDITOR");
    expect(r?.url).toMatch(/^https:\/\/app\.caminhoazul\.com\.br\/r\/[A-Za-z0-9_-]{32}$/);
    const token = r!.url!.split("/r/")[1];
    const data = m.prisma.shareLink.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ childId: "c1", label: "Dra. Ana – neuro", periodDays: 30, createdById: "u1", tokenHash: sha256(token) });
    expect(JSON.stringify(data)).not.toContain(token);
    const days = (data.expiresAt.getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(6.9);
    expect(days).toBeLessThan(7.1);
    const [, action, entity, , summary] = m.audit.mock.calls[0];
    expect([action, entity]).toEqual(["SHARE", "ShareLink"]);
    expect(summary).not.toContain("Ana");
  });

  it("valida período e validade", async () => {
    expect((await createShareLink(undefined, form({ ...valid, periodDays: "15" })))?.error).toMatch(/quantos dias/);
    expect((await createShareLink(undefined, form({ ...valid, validDays: "365" })))?.error).toMatch(/quanto tempo/);
    expect((await createShareLink(undefined, form({ ...valid, label: "" })))?.error).toMatch(/para quem/);
    expect(m.prisma.shareLink.create).not.toHaveBeenCalled();
  });

  it("limita os links ativos e recusa sem permissão", async () => {
    m.prisma.shareLink.count.mockResolvedValue(20);
    expect((await createShareLink(undefined, form(valid)))?.error).toMatch(/20 links ativos/);
    m.requireChild.mockRejectedValueOnce(new m.AccessError("Você não tem permissão para fazer isso."));
    expect((await createShareLink(undefined, form(valid)))?.error).toMatch(/permissão/);
    expect(m.prisma.shareLink.create).not.toHaveBeenCalled();
  });
});

describe("revokeShareLink", () => {
  it("cancela só link da família ativa", async () => {
    m.prisma.shareLink.findFirst.mockResolvedValue({ id: "sl1", revokedAt: null });
    const url = await redirectOf(revokeShareLink(form({ id: "sl1" })));
    expect(url).toBe("/relatorios/compartilhar?cancelado=1");
    expect(m.requireFamily).toHaveBeenCalledWith("EDITOR");
    expect(m.prisma.shareLink.findFirst.mock.calls[0][0].where).toEqual({ id: "sl1", child: { familyId: "fam1" } });
    expect(m.prisma.shareLink.update.mock.calls[0][0]).toMatchObject({ where: { id: "sl1" } });
    expect(m.prisma.shareLink.update.mock.calls[0][0].data.revokedAt).toBeInstanceOf(Date);
    expect(m.audit).toHaveBeenCalledWith(m.ctx, "SHARE", "ShareLink", "sl1", "Link do relatório cancelado");
  });

  it("link de outra família ou id inválido não muda nada", async () => {
    m.prisma.shareLink.findFirst.mockResolvedValue(null);
    expect(await redirectOf(revokeShareLink(form({ id: "sl9" })))).toBe("/relatorios/compartilhar?erro=1");
    expect(await redirectOf(revokeShareLink(form({ id: "../x" })))).toBe("/relatorios/compartilhar?erro=1");
    expect(m.prisma.shareLink.update).not.toHaveBeenCalled();
  });

  it("sem permissão avisa", async () => {
    m.requireFamily.mockRejectedValueOnce(new m.AccessError());
    expect(await redirectOf(revokeShareLink(form({ id: "sl1" })))).toBe("/relatorios/compartilhar?erro=permissao");
  });
});
