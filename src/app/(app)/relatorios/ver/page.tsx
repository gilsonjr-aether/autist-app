import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireActiveChild } from "@/lib/access";
import { isAiConfigured } from "@/lib/ai";
import { loadReportData } from "@/lib/report";
import { AI_DAILY_LIMIT, AI_WINDOW_MS, periodText, resolveReportRange } from "@/lib/report-utils";
import { Card, Notice, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ReportView } from "@/components/report/report-view";
import { ReportPrintButton } from "@/components/report/print-button";
import { AiSummary } from "@/components/report/ai-summary";

export const metadata = { title: "Relatório" };

/** O resumo com IA (server action desta página) pode levar até ~50 s. */
export const maxDuration = 60;

export default async function ViewReportPage({
  searchParams,
}: {
  searchParams: Promise<{ de?: string | string[]; ate?: string | string[] }>;
}) {
  const { ctx, child } = await requireActiveChild();
  const { de, ate } = await searchParams;
  const { range, notice } = resolveReportRange(de, ate);
  const data = await loadReportData(child.id, range.from, range.to);

  const aiOn = isAiConfigured();
  // Só a responsável principal (OWNER) gera o resumo, com o consentimento dela.
  const aiReady = aiOn && ctx.isOwner && ctx.user.aiConsent;
  const aiUsed = aiReady
    ? await prisma.auditLog.count({
        where: { userId: ctx.user.id, action: "AI_SUMMARY", createdAt: { gte: new Date(Date.now() - AI_WINDOW_MS) } },
      })
    : 0;

  return (
    <div className="space-y-7">
      <div className="no-print space-y-4">
        <PageHeader
          title="Relatório"
          back="/relatorios"
          backLabel="Relatórios"
          subtitle={`${data.child.callName} · ${periodText(data.from, data.lastDay, data.days)}`}
        />
        {notice && <Notice tone="warn">{notice}</Notice>}
        <div className={`grid gap-2 ${ctx.canEdit ? "grid-cols-2" : "grid-cols-1"}`}>
          <ReportPrintButton className="btn btn-secondary" />
          {ctx.canEdit && (
            <Link href="/relatorios/compartilhar" className="btn btn-secondary">
              <Icon name="share" size={18} /> Compartilhar
            </Link>
          )}
        </div>
        <p className="text-[0.85rem] text-muted -mt-1 ml-0.5">
          No celular, “Imprimir” deixa salvar em PDF para mandar por WhatsApp ou e-mail.
        </p>
      </div>

      {aiOn &&
        (aiReady ? (
          <AiSummary
            childId={child.id}
            de={range.de}
            ate={range.ate}
            remaining={Math.max(0, AI_DAILY_LIMIT - aiUsed)}
            limit={AI_DAILY_LIMIT}
          />
        ) : (
          <div className="no-print">
            <Card title="Resumo com IA (opcional)">
              <div className="space-y-3">
                <p className="text-[0.92rem]">
                  Um assistente de inteligência artificial pode escrever um resumo curto deste relatório, com perguntas para
                  levar à equipe.
                </p>
                <p className="text-[0.85rem] text-muted">
                  Para isso, os números e os registros de crise do período são enviados, sem o nome da criança e sem nomes de
                  pessoas, à Anthropic, empresa que faz o assistente Claude. O texto não fica salvo.
                  {ctx.isOwner
                    ? " Essa opção vem desligada e só funciona se você ativar."
                    : " Como são dados de saúde da criança, só a responsável principal da família pode ativar e gerar o resumo."}
                </p>
                {ctx.isOwner ? (
                  <Link href="/seguranca/privacidade" className="btn btn-tinted w-full">
                    <Icon name="shield" size={18} /> Ativar em Segurança e privacidade
                  </Link>
                ) : (
                  <p className="text-[0.85rem]">Se for útil para a consulta, peça a ela para gerar o resumo.</p>
                )}
              </div>
            </Card>
          </div>
        ))}

      <ReportView
        data={data}
        emptyAction={
          ctx.canEdit ? (
            <Link href="/diario/novo" className="btn">
              <Icon name="plus" size={18} /> Registrar no diário
            </Link>
          ) : undefined
        }
      />
    </div>
  );
}
