import Link from "next/link";
import { getActiveChild, requireFamily } from "@/lib/access";
import { Card, Chip, List, PageHeader, ProgressBar } from "@/components/ui";
import { Icon } from "@/components/icons";
import { LegalNotice } from "@/components/content/legal-notice";
import { RightStatusChip } from "@/components/content/right-status-chip";
import { REVIEW_NOTE } from "@/lib/content/types";
import { progressSentence, rightsByCategory, summarizeProgress } from "@/lib/content/rights";
import { LETTERS } from "@/lib/content/letters";
import { childCallName, loadRightStatuses } from "./_lib/data";

export const metadata = { title: "Direitos" };

export default async function RightsPage() {
  const ctx = await requireFamily();
  const child = await getActiveChild(ctx);
  const rows = child ? await loadRightStatuses(child.id) : [];
  const statusByKey = new Map(rows.map((r) => [r.rightKey, r.status]));
  const summary = summarizeProgress(rows);
  const name = child ? childCallName(child) : null;
  const groups = rightsByCategory();

  return (
    <>
      <PageHeader
        title="Direitos"
        emoji="⚖️"
        subtitle="O que a lei garante para a criança autista, passo a passo: quem tem direito, onde pedir e o que fazer se negarem."
      />

      <div className="space-y-7">
        {child && name ? (
          <Card title={`Acompanhamento de ${name}`}>
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-semibold">{progressSentence(summary)}</p>
                <span className="num text-muted text-[0.9rem]">{summary.pct}%</span>
              </div>
              <ProgressBar pct={summary.pct} color="var(--pos)" />
              {summary.active + summary.denied > 0 ? (
                <div className="flex flex-wrap gap-1.5" aria-label="Resumo por situação">
                  {summary.inProgress > 0 && <Chip tone="warn">🟡 {summary.inProgress} em andamento</Chip>}
                  {summary.done > 0 && <Chip tone="pos">🟢 {summary.done} conseguido{summary.done > 1 ? "s" : ""}</Chip>}
                  {summary.denied > 0 && <Chip>🔴 {summary.denied} negado{summary.denied > 1 ? "s" : ""} — dá para recorrer</Chip>}
                </div>
              ) : (
                <p className="text-[0.9rem] text-muted">
                  {ctx.canEdit
                    ? "Abra um direito, leia o passo a passo e marque a situação do pedido. Assim você guarda protocolos e anotações num lugar só, e toda a família acompanha."
                    : "Quando a família começar a acompanhar os pedidos, a situação de cada direito aparece aqui."}
                </p>
              )}
            </div>
          </Card>
        ) : (
          <Card>
            <p className="text-[0.95rem]">
              Leia os guias à vontade. Para acompanhar os pedidos (situação, protocolo e anotações), cadastre a criança.
            </p>
            {ctx.canEdit && (
              <Link href="/crianca/nova" className="btn btn-tinted mt-3">
                <Icon name="plusCircle" size={18} /> Cadastrar a criança
              </Link>
            )}
          </Card>
        )}

        <List>
          <Link href="/direitos/modelos" className="row">
            <span className="avatar" aria-hidden="true">
              📄
            </span>
            <span className="flex-1 min-w-0">
              <span className="block font-medium">Modelos de documentos</span>
              <span className="block text-[0.8rem] text-muted">
                {LETTERS.length} pedidos prontos para a escola, o plano de saúde e as consultas
              </span>
            </span>
            <Icon name="chevronRight" size={16} stroke={2.2} className="chev" />
          </Link>
        </List>

        {groups.map(({ category, rights }) => (
          <List key={category.value} title={category.label}>
            {rights.map((r) => {
              const status = statusByKey.get(r.key);
              return (
                <Link key={r.key} href={`/direitos/${r.key}`} className="row !items-start">
                  <span className="avatar" aria-hidden="true">
                    {r.emoji}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-medium leading-snug">{r.title}</span>
                    <span className="block text-[0.82rem] text-muted mt-0.5 leading-snug">{r.summary}</span>
                    {status && status !== "NAO_INICIADO" && (
                      <span className="block mt-1.5">
                        <RightStatusChip status={status} />
                      </span>
                    )}
                  </span>
                  <Icon name="chevronRight" size={16} stroke={2.2} className="chev self-center" />
                </Link>
              );
            })}
          </List>
        ))}

        <LegalNotice />
        <p className="text-[0.8rem] text-muted text-center">{REVIEW_NOTE}</p>
      </div>
    </>
  );
}
