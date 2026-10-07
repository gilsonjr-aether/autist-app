import Link from "next/link";
import { requireActiveChild } from "@/lib/access";
import { decryptOpt } from "@/lib/crypto";
import { Card, Chip, EmptyState, HealthDisclaimer, List, Notice, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { DocStatusChip } from "@/components/saude/doc-status-chip";
import { DOC_KINDS, labelOf, optionOf } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { checklist, docStatus, sortByUrgency, statusCounts } from "@/lib/documents";
import { callName } from "@/lib/crianca-profile";
import { loadDocuments } from "../_lib/data";

export const metadata = { title: "Documentos" };

type SearchParams = Promise<{ salvo?: string; excluido?: string }>;

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2 text-[0.9rem]">
      <span className="text-muted w-32 shrink-0">{label}</span>
      <span className="min-w-0 break-words">{children}</span>
    </div>
  );
}

export default async function DocumentsPage({ searchParams }: { searchParams: SearchParams }) {
  const { ctx, child } = await requireActiveChild();
  const sp = await searchParams;
  const name = callName(child);
  const now = new Date();
  const docs = sortByUrgency(await loadDocuments(child.id), now);
  const counts = statusCounts(docs, now);
  const list = checklist(docs, now);

  return (
    <>
      <PageHeader
        title="Documentos"
        back="/saude"
        backLabel="Saúde"
        subtitle={`Laudos, receitas e carteirinhas de ${name}, com a validade de cada um.`}
        action={
          ctx.canEdit && docs.length > 0 ? (
            <Link href="/saude/documentos/novo" className="btn">
              <Icon name="plus" size={18} stroke={2.2} /> Novo
            </Link>
          ) : undefined
        }
      />

      <div className="space-y-7">
        {sp.salvo && <Notice tone="pos" title="Documento salvo!">Se tiver validade, o app avisa 30 dias antes de vencer.</Notice>}
        {sp.excluido && <Notice tone="pos" title="Documento excluído.">Ele saiu da lista.</Notice>}

        <Notice title="Dica 💡">
          Laudo e relatórios costumam ser pedidos para CIPTEA, BPC, plano de saúde e escola. Anote a validade e onde cada um
          está guardado para achar rápido quando pedirem.
        </Notice>

        {docs.length > 0 && (counts.VENCIDO > 0 || counts.VENCE_EM_BREVE > 0) && (
          <div className="flex flex-wrap gap-2" aria-label="Resumo">
            {counts.VENCIDO > 0 && (
              <span className="chip" style={{ background: "color-mix(in srgb, var(--neg) 14%, transparent)", color: "var(--neg)" }}>
                {counts.VENCIDO} {counts.VENCIDO === 1 ? "vencido" : "vencidos"}
              </span>
            )}
            {counts.VENCE_EM_BREVE > 0 && <Chip tone="warn">{counts.VENCE_EM_BREVE} vencendo em até 30 dias</Chip>}
            {counts.EM_DIA > 0 && <Chip tone="pos">{counts.EM_DIA} em dia</Chip>}
          </div>
        )}

        <List title="Os que costumam ser pedidos" footer={ctx.canEdit ? "Toque em um item que falta para cadastrar." : undefined}>
          {list.map((item) => {
            const kind = optionOf(DOC_KINDS, item.kind);
            const body = (
              <>
                <span className="text-xl w-7 text-center shrink-0" aria-hidden="true">
                  {item.count > 0 ? "✅" : "⬜"}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-medium">
                    {kind?.label ?? item.kind}
                    {item.count > 1 && <span className="text-muted font-normal"> · {item.count}</span>}
                  </span>
                  <span className="block text-[0.8rem] text-muted">{item.hint}</span>
                </span>
                {item.status ? <DocStatusChip status={item.status} /> : <span className="sr-only">Não cadastrado</span>}
              </>
            );
            return item.count === 0 && ctx.canEdit ? (
              <Link key={item.kind} href={`/saude/documentos/novo?tipo=${item.kind}`} className="row">
                {body}
                <Icon name="plusCircle" size={20} className="text-accent shrink-0" />
              </Link>
            ) : (
              <div key={item.kind} className="row">
                {body}
              </div>
            );
          })}
        </List>

        {docs.length === 0 ? (
          <Card>
            <EmptyState
              emoji="📄"
              action={
                ctx.canEdit ? (
                  <Link href="/saude/documentos/novo" className="btn btn-lg">
                    + Cadastrar o primeiro documento
                  </Link>
                ) : undefined
              }
            >
              Aqui você controla os documentos de {name}: quando cada um vence e onde está guardado. O app avisa antes de vencer,
              para não ser pega de surpresa num pedido do plano ou da escola.
              {!ctx.canEdit && " Quando alguém da família cadastrar, aparece aqui."}
            </EmptyState>
          </Card>
        ) : (
          <List title={`Todos os documentos (${docs.length})`}>
            {docs.map((d) => {
              const st = docStatus(d.expiresAt, now);
              const kind = optionOf(DOC_KINDS, d.kind);
              const notes = decryptOpt(d.notes);
              return (
                <details key={d.id} className="row !block">
                  <summary className="flex items-center gap-3 min-h-[44px]">
                    <span className="avatar" aria-hidden="true">
                      {kind?.emoji ?? "📎"}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block truncate font-medium">{d.title}</span>
                      <span className="block text-[0.8rem] text-muted truncate">
                        {[d.issuer, st.kind === "SEM_VALIDADE" ? null : st.detail].filter(Boolean).join(" · ") || labelOf(DOC_KINDS, d.kind)}
                      </span>
                    </span>
                    <DocStatusChip status={st} />
                    <Icon name="chevronRight" size={16} stroke={2.2} className="chev rotate-when-open" />
                  </summary>
                  <div className="pt-3 pb-1 space-y-1.5 pl-1">
                    <Detail label="Tipo">{labelOf(DOC_KINDS, d.kind)}</Detail>
                    {d.issuer && <Detail label="Quem emitiu">{d.issuer}</Detail>}
                    <Detail label="Emitido em">{d.issuedAt ? formatDate(d.issuedAt) : "—"}</Detail>
                    <Detail label="Validade">
                      {d.expiresAt ? `${formatDate(d.expiresAt)} · ${st.kind === "VENCIDO" ? st.detail : st.label}` : "Sem validade"}
                    </Detail>
                    {d.location && <Detail label="Onde está">{d.location}</Detail>}
                    {notes && (
                      <Detail label="Observações">
                        <span className="whitespace-pre-wrap">{notes}</span>
                      </Detail>
                    )}
                    {ctx.canEdit && (
                      <div className="pt-2">
                        <Link href={`/saude/documentos/${d.id}/editar`} className="btn btn-sm btn-secondary">
                          <Icon name="pencil" size={16} /> Editar ou excluir
                        </Link>
                      </div>
                    )}
                  </div>
                </details>
              );
            })}
          </List>
        )}

        <HealthDisclaimer />
      </div>
    </>
  );
}
