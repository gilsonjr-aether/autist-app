import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireFamily } from "@/lib/access";
import { formatTime, formatWeekdayLong } from "@/lib/dates";
import { capitalize, childCallName, logTypeOption, one } from "@/lib/diary";
import { authorLabels, byLine, decryptLog, findLinkedMilestone } from "@/lib/diary-data";
import { Notice, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ConfirmSubmit } from "@/components/submit-button";
import { LogDetails, LogMeta } from "@/components/diario/log-details";
import { deleteLog } from "@/actions/diario";

export const metadata = { title: "Registro do diário" };

export default async function LogDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ atualizado?: string | string[] }>;
}) {
  const ctx = await requireFamily();
  const { id } = await params;
  const { atualizado } = await searchParams;

  const raw = await prisma.logEntry.findFirst({
    where: { id, child: { familyId: ctx.family.id } },
    include: { child: { select: { id: true, name: true, nickname: true } } },
  });
  if (!raw) notFound();

  const log = decryptLog(raw);
  const [authors, linked] = await Promise.all([
    authorLabels(ctx, [log.authorId]),
    log.type === "CONQUISTA" ? findLinkedMilestone(log.childId, log.occurredAt) : Promise.resolve(null),
  ]);
  const opt = logTypeOption(log.type);
  const name = childCallName(raw.child);
  const when = `${formatWeekdayLong(log.occurredAt)} às ${formatTime(log.occurredAt)}`;

  return (
    <>
      <PageHeader
        title={opt.label}
        emoji={opt.emoji}
        back="/diario"
        backLabel="Diário"
        subtitle={`${capitalize(when)} · ${name}`}
      />
      <div className="space-y-5">
        {one(atualizado) === "1" && (
          <Notice tone="pos" className="toast">
            Alterações salvas.
          </Notice>
        )}

        <LogDetails log={log} linkedMilestone={linked ? { title: linked.title, area: linked.area } : null} />

        <LogMeta log={log} author={byLine(authors, log.authorId)} />

        {ctx.canEdit && (
          <div className="flex flex-col sm:flex-row gap-2 no-print">
            <Link href={`/diario/${log.id}/editar`} className="btn btn-secondary flex-1">
              <Icon name="pencil" size={18} /> Editar
            </Link>
            <form action={deleteLog} className="flex-1 flex">
              <input type="hidden" name="id" value={log.id} />
              <ConfirmSubmit
                className="btn btn-danger flex-1"
                message={
                  linked
                    ? "Excluir este registro? O marco do desenvolvimento criado a partir dele também será excluído."
                    : "Excluir este registro? Essa ação não pode ser desfeita."
                }
              >
                <Icon name="trash" size={18} /> Excluir
              </ConfirmSubmit>
            </form>
          </div>
        )}
      </div>
    </>
  );
}
