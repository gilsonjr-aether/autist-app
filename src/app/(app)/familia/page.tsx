import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireFamily } from "@/lib/access";
import { RELATIONS, labelOf } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { leaveProblem, ownerCount, sortMembers } from "@/lib/familia-rules";
import { isVisibleActivity, targetsPerson } from "@/lib/familia-activity";
import { roleLabel } from "@/lib/invites";
import { isStrongCalendarToken } from "@/lib/ics";
import { Card, Chip, EmptyState, List, Notice, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit, SubmitButton } from "@/components/submit-button";
import { Icon } from "@/components/icons";
import { MemberRow } from "@/components/familia/member-row";
import { InviteForm } from "@/components/familia/invite-form";
import { ActivityList, type ActivityItem } from "@/components/familia/activity-list";
import { leaveFamily, renameFamily, revokeInvite } from "@/actions/familia";
import { switchFamily } from "@/actions/context";

export const metadata = { title: "Família" };

const ACTIVITY_SHOWN = 40;

type SearchParams = Promise<{ removido?: string; agenda?: string; cancelado?: string; erro?: string }>;

const ERRORS: Record<string, string> = {
  permissao: "Só a pessoa responsável principal pode fazer isso.",
  convite: "Este convite já tinha sido usado ou cancelado.",
};

export default async function FamilyPage({ searchParams }: { searchParams: SearchParams }) {
  const ctx = await requireFamily();
  const sp = await searchParams;
  const now = new Date();
  const familyId = ctx.family.id;

  const [memberRows, invites, logs] = await Promise.all([
    prisma.membership.findMany({
      where: { familyId },
      select: { id: true, userId: true, role: true, relation: true, createdAt: true, user: { select: { name: true } } },
    }),
    ctx.isOwner
      ? prisma.invite.findMany({
          where: { familyId, usedAt: null, revokedAt: null, expiresAt: { gt: now } },
          select: { id: true, label: true, role: true, relation: true, expiresAt: true, createdAt: true, createdById: true },
          orderBy: { createdAt: "desc" },
          take: 50,
        })
      : Promise.resolve([]),
    ctx.canEdit
      ? prisma.auditLog.findMany({
          where: { familyId, entity: { not: "SelfCareCheckin" } },
          select: { id: true, userId: true, action: true, entity: true, entityId: true, summary: true, createdAt: true },
          orderBy: { createdAt: "desc" },
          take: ACTIVITY_SHOWN,
        })
      : Promise.resolve([]),
  ]);

  const members = sortMembers(
    memberRows.map((m) => ({ id: m.id, userId: m.userId, name: m.user.name, role: m.role, relation: m.relation, createdAt: m.createdAt })),
    ctx.user.id
  );
  const owners = ownerCount(members);
  const leaveBlock = leaveProblem(members, ctx.user.id);
  const calendarLink = isStrongCalendarToken(ctx.family.calendarToken);

  // Nomes para a atividade: quem fez e, quando é uma pessoa, quem foi o alvo (inclui quem já saiu).
  const visibleLogs = logs.filter((l) => isVisibleActivity(l.entity));
  const nameById = new Map(members.map((m) => [m.userId, m.name]));
  const missing = new Set<string>();
  for (const l of visibleLogs) {
    if (!nameById.has(l.userId)) missing.add(l.userId);
    if (targetsPerson(l.entity) && l.entityId && !nameById.has(l.entityId)) missing.add(l.entityId);
  }
  for (const i of invites) if (!nameById.has(i.createdById)) missing.add(i.createdById);
  if (missing.size > 0) {
    const extra = await prisma.user.findMany({ where: { id: { in: [...missing] } }, select: { id: true, name: true } });
    for (const u of extra) nameById.set(u.id, u.name);
  }
  const activity: ActivityItem[] = visibleLogs.map((l) => ({
    id: l.id,
    actorName: l.userId === ctx.user.id ? "Você" : (nameById.get(l.userId) ?? "Alguém"),
    action: l.action,
    entity: l.entity,
    targetName: targetsPerson(l.entity) && l.entityId ? (nameById.get(l.entityId) ?? null) : null,
    targetIsYou: targetsPerson(l.entity) && l.entityId === ctx.user.id,
    summary: l.summary,
    createdAt: l.createdAt,
  }));

  const errorText = sp.erro ? (ERRORS[sp.erro] ?? "Não foi possível concluir agora. Tente de novo em instantes.") : null;

  return (
    <>
      <PageHeader
        title="Família"
        emoji="🏡"
        subtitle={
          <>
            <strong className="text-[var(--text)] font-semibold">{ctx.family.name}</strong> · quem acompanha o cuidado e o que
            cada pessoa pode fazer.
          </>
        }
      />

      <div className="space-y-7">
        {sp.removido && (
          <Notice tone="pos" title="Pessoa removida.">
            Ela não tem mais acesso aos dados da família. Os convites e os links de relatório que ela tinha criado foram
            cancelados.
          </Notice>
        )}
        {sp.removido && sp.agenda && (
          <Notice tone="warn" title="O link da agenda no celular mudou.">
            Para essa pessoa parar de receber os compromissos, o link antigo do calendário deixou de funcionar. Quem assina a
            agenda no celular precisa assinar de novo.{" "}
            <Link href="/agenda/assinar" className="link">
              Assinar a agenda de novo
            </Link>
          </Notice>
        )}
        {sp.cancelado && (
          <Notice tone="pos" title="Convite cancelado.">
            O link não funciona mais. Quem tentar abrir vai ver que o convite foi cancelado.
          </Notice>
        )}
        {errorText && <Notice tone="danger">{errorText}</Notice>}

        {ctx.isOwner && (
          <Card title="Nome da família">
            <ActionForm action={renameFamily} className="space-y-3">
              <label htmlFor="family-name" className="sr-only">
                Nome da família
              </label>
              <input
                id="family-name"
                name="name"
                className="input"
                required
                maxLength={60}
                defaultValue={ctx.family.name}
                autoComplete="off"
              />
              <SubmitButton className="btn btn-secondary w-full">Salvar nome</SubmitButton>
            </ActionForm>
          </Card>
        )}

        <List
          title={`Pessoas (${members.length})`}
          footer={
            ctx.isOwner
              ? "Toque em “Gerenciar” para mudar o que cada pessoa pode fazer ou para remover alguém."
              : "Só a pessoa responsável principal convida e muda o acesso das pessoas."
          }
        >
          {members.map((m) => (
            <MemberRow
              key={m.id}
              member={m}
              isMe={m.userId === ctx.user.id}
              manage={ctx.isOwner}
              isLastOwner={m.role === "OWNER" && owners <= 1}
              calendarLink={calendarLink}
            />
          ))}
        </List>

        {ctx.isOwner && members.length === 1 && (
          <Card>
            <EmptyState
              emoji="🤝"
              action={
                <a href="#convidar" className="btn btn-lg">
                  + Convidar a primeira pessoa
                </a>
              }
            >
              Cuidar junto fica mais leve. Convide o pai, a avó, a babá ou a terapeuta: cada pessoa vê (ou registra) o dia a dia
              da criança no próprio celular.
            </EmptyState>
          </Card>
        )}

        {ctx.isOwner && (
          <section id="convidar" aria-labelledby="convidar-titulo" className="space-y-2 scroll-mt-4">
            <h2 id="convidar-titulo" className="section-title">
              Convidar alguém
            </h2>
            <div className="card p-4">
              <InviteForm familyName={ctx.family.name} />
            </div>
          </section>
        )}

        {ctx.isOwner && (
          <section id="convites" className="scroll-mt-4">
            <List
              title={`Convites esperando resposta${invites.length ? ` (${invites.length})` : ""}`}
              footer={
                invites.length > 0
                  ? "Perdeu o link? Por segurança ele não aparece de novo: cancele e crie outro convite."
                  : undefined
              }
            >
              {invites.length === 0 ? (
                <div className="row text-muted text-[0.92rem]">Nenhum convite pendente.</div>
              ) : (
                invites.map((inv) => {
                  const by = inv.createdById === ctx.user.id ? null : nameById.get(inv.createdById);
                  return (
                    <div key={inv.id} className="row !items-start flex-col !gap-2">
                      <div className="w-full flex items-start justify-between gap-3">
                        <span className="min-w-0">
                          <span className="block font-semibold break-words">{inv.label || "Convite sem nome"}</span>
                          <span className="block text-[0.82rem] text-muted">
                            {inv.relation ? `${labelOf(RELATIONS, inv.relation)} · ` : ""}
                            {roleLabel(inv.role)}
                          </span>
                        </span>
                        <Chip>até {formatDate(inv.expiresAt)}</Chip>
                      </div>
                      <p className="text-[0.8rem] text-muted">
                        Criado em {formatDate(inv.createdAt)}
                        {by ? ` por ${by}` : ""}
                      </p>
                      <form action={revokeInvite}>
                        <input type="hidden" name="id" value={inv.id} />
                        <ConfirmSubmit
                          className="btn btn-danger btn-sm"
                          message={`Cancelar o convite${inv.label ? ` de ${inv.label}` : ""}? O link para de funcionar.`}
                        >
                          <Icon name="close" size={16} /> Cancelar convite
                        </ConfirmSubmit>
                      </form>
                    </div>
                  );
                })
              )}
            </List>
          </section>
        )}

        {ctx.families.length > 1 && (
          <List title="Suas famílias" footer="Você participa de mais de uma família. Os dados de cada uma ficam separados.">
            {ctx.families.map((f) => {
              const active = f.id === familyId;
              return (
                <div key={f.id} className="row">
                  <span className="avatar" aria-hidden="true">
                    🏡
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block truncate font-medium">{f.name}</span>
                    <span className="block text-[0.8rem] text-muted truncate">{roleLabel(f.role)}</span>
                  </span>
                  {active ? (
                    <Chip tone="accent">Em uso</Chip>
                  ) : (
                    <form action={switchFamily}>
                      <input type="hidden" name="familyId" value={f.id} />
                      <SubmitButton className="btn btn-secondary btn-sm" pendingLabel="Trocando…">
                        Usar esta família
                      </SubmitButton>
                    </form>
                  )}
                </div>
              );
            })}
          </List>
        )}

        {ctx.canEdit && <ActivityList items={activity} now={now} />}

        <section aria-labelledby="sair" className="space-y-2">
          <h2 id="sair" className="section-title">
            Sair da família
          </h2>
          <div className="card p-4 space-y-3">
            {leaveBlock ? (
              <p className="text-[0.9rem] text-muted">{leaveBlock}</p>
            ) : (
              <>
                <p className="text-[0.9rem] text-muted">
                  Você deixa de ver e registrar os dados de {ctx.family.name}. Sua conta continua existindo. Para voltar, só com
                  um novo convite.
                </p>
                {ctx.canEdit && (
                  <p className="text-[0.85rem] text-muted">
                    Os links de relatório e os convites que você criou nesta família deixam de funcionar
                    {calendarLink ? ", e o link da agenda no celular é trocado para quem continua na família" : ""}.
                  </p>
                )}
                <ActionForm action={leaveFamily} className="space-y-2">
                  <input type="hidden" name="familyId" value={familyId} />
                  <ConfirmSubmit
                    className="btn btn-danger w-full"
                    message={`Sair de ${ctx.family.name}? Você deixa de ver os dados da família e só volta com um novo convite.`}
                  >
                    <Icon name="logout" size={18} /> Sair da família
                  </ConfirmSubmit>
                </ActionForm>
              </>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
