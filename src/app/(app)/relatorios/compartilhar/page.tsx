import { prisma } from "@/lib/db";
import { requireActiveChild } from "@/lib/access";
import { childCallName, firstName } from "@/lib/diary";
import { formatDate, formatDateTime, relativeDayLabel, formatTime } from "@/lib/dates";
import { shareLinkStatus, sharePeriodText, type ShareStatus } from "@/lib/report-utils";
import { Card, Chip, EmptyState, List, Notice, PageHeader } from "@/components/ui";
import { ConfirmSubmit } from "@/components/submit-button";
import { Icon } from "@/components/icons";
import { ShareLinkForm } from "@/components/report/share-link-form";
import { revokeShareLink } from "@/actions/relatorios";

export const metadata = { title: "Compartilhar relatório" };

const ENDED_SHOWN = 10;

const STATUS_CHIP: Record<ShareStatus, { label: string; tone?: "pos" | "warn" }> = {
  ATIVO: { label: "Ativo", tone: "pos" },
  EXPIRADO: { label: "Expirou" },
  CANCELADO: { label: "Cancelado" },
};

function lastViewText(at: Date | null, count: number, now: Date): string {
  if (!at || count === 0) return "Ainda não foi aberto";
  const views = count === 1 ? "Aberto 1 vez" : `Aberto ${count} vezes`;
  return `${views} · último acesso ${relativeDayLabel(at, now).toLowerCase()} às ${formatTime(at)}`;
}

export default async function ShareReportPage({
  searchParams,
}: {
  searchParams: Promise<{ cancelado?: string; erro?: string }>;
}) {
  const { ctx, child } = await requireActiveChild();
  const { cancelado, erro } = await searchParams;
  const name = childCallName(child);
  const now = new Date();

  const [links, members] = await Promise.all([
    prisma.shareLink.findMany({
      where: { childId: child.id },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
    prisma.membership.findMany({
      where: { familyId: ctx.family.id },
      select: { userId: true, user: { select: { name: true } } },
    }),
  ]);
  const memberName = new Map(members.map((m) => [m.userId, firstName(m.user.name)]));
  const active = links.filter((l) => shareLinkStatus(l, now) === "ATIVO");
  const ended = links.filter((l) => shareLinkStatus(l, now) !== "ATIVO").slice(0, ENDED_SHOWN);

  return (
    <>
      <PageHeader
        title="Compartilhar com a equipe"
        back="/relatorios"
        backLabel="Relatórios"
        subtitle={`Crie um link para a terapeuta ou o médico ler o relatório de ${name}, sem precisar de conta.`}
      />

      <div className="space-y-7">
        {cancelado && (
          <Notice tone="pos" title="Link cancelado.">
            Quem tentar abrir agora vai ver que o relatório não está mais disponível.
          </Notice>
        )}
        {erro && (
          <Notice tone="danger">
            {erro === "permissao"
              ? "Você não tem permissão para cancelar links. Peça para quem cuida da família."
              : "Não foi possível cancelar o link agora. Tente de novo."}
          </Notice>
        )}

        <Notice tone="warn" title="Antes de enviar">
          Quem tiver o link vê o relatório do período, inclusive anotações do diário, remédios e as perguntas para a equipe
          anotadas nesse período. Mande só para quem cuida de {name} e cancele quando não precisar mais.
        </Notice>

        {ctx.canEdit ? (
          <Card title="Novo link">
            <ShareLinkForm childId={child.id} childName={name} />
          </Card>
        ) : (
          <Notice title="Acesso somente de leitura">
            Só quem pode registrar e editar cria e cancela links. Se precisar de um, peça para a pessoa responsável pela família.
          </Notice>
        )}

        <List
          title={`Links ativos${active.length ? ` (${active.length})` : ""}`}
          footer={
            active.length > 0
              ? "Perdeu algum endereço? Por segurança ele não aparece de novo: cancele e crie outro."
              : undefined
          }
        >
          {active.length === 0 ? (
            <EmptyState emoji="🔗">
              {ctx.canEdit
                ? `Nenhum link ativo. Quando a terapeuta ou o médico precisar ver os registros de ${name}, crie um link aqui: ele para de funcionar sozinho.`
                : "Nenhum link ativo no momento."}
            </EmptyState>
          ) : (
            active.map((l) => {
              const by = memberName.get(l.createdById);
              return (
                <div key={l.id} className="row !items-start flex-col !gap-2">
                  <div className="w-full flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block font-semibold break-words">{l.label || "Link sem nome"}</span>
                      <span className="block text-[0.82rem] text-muted">
                        Mostra os {sharePeriodText(l.periodDays)} · vale até {formatDate(l.expiresAt)}
                      </span>
                    </span>
                    <Chip tone={STATUS_CHIP.ATIVO.tone}>{STATUS_CHIP.ATIVO.label}</Chip>
                  </div>
                  <p className="text-[0.82rem] text-muted">
                    Criado em {formatDateTime(l.createdAt)}
                    {by ? ` por ${by}` : ""}
                  </p>
                  <p className="text-[0.85rem] flex items-center gap-1.5">
                    <Icon name="eye" size={16} className="text-muted shrink-0" />
                    {lastViewText(l.lastViewedAt, l.viewCount, now)}
                  </p>
                  {ctx.canEdit && (
                    <form action={revokeShareLink} className="w-full">
                      <input type="hidden" name="id" value={l.id} />
                      <ConfirmSubmit
                        className="btn btn-danger btn-sm"
                        message="Cancelar este link? Quem tentar abrir vai ver que o relatório não está mais disponível."
                      >
                        <Icon name="close" size={16} /> Cancelar link
                      </ConfirmSubmit>
                    </form>
                  )}
                </div>
              );
            })
          )}
        </List>

        {ended.length > 0 && (
          <List title="Encerrados" footer="Links que expiraram ou foram cancelados não abrem mais o relatório.">
            {ended.map((l) => {
              const st = STATUS_CHIP[shareLinkStatus(l, now)];
              return (
                <div key={l.id} className="row">
                  <span className="flex-1 min-w-0">
                    <span className="block truncate">{l.label || "Link sem nome"}</span>
                    <span className="block text-[0.8rem] text-muted">
                      {l.revokedAt ? `Cancelado em ${formatDate(l.revokedAt)}` : `Expirou em ${formatDate(l.expiresAt)}`} ·{" "}
                      {l.viewCount === 1 ? "aberto 1 vez" : `aberto ${l.viewCount} vezes`}
                    </span>
                  </span>
                  <Chip tone={st.tone}>{st.label}</Chip>
                </div>
              );
            })}
          </List>
        )}
      </div>
    </>
  );
}
