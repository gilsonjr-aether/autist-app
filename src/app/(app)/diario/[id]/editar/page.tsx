import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireFamily } from "@/lib/access";
import { childCallName, defaultMilestoneTitle, isLogType, logTypeOption } from "@/lib/diary";
import { decryptLog, findLinkedMilestone } from "@/lib/diary-data";
import { Notice, PageHeader } from "@/components/ui";
import { LogForm } from "@/components/diario/log-form";

export const metadata = { title: "Editar registro" };

export default async function EditLogPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireFamily();
  const { id } = await params;

  const raw = await prisma.logEntry.findFirst({
    where: { id, child: { familyId: ctx.family.id } },
    include: { child: { select: { id: true, name: true, nickname: true } } },
  });
  if (!raw || !isLogType(raw.type)) notFound();

  const back = `/diario/${raw.id}`;
  const opt = logTypeOption(raw.type);

  if (!ctx.canEdit) {
    return (
      <>
        <PageHeader title="Editar registro" back={back} />
        <Notice tone="warn" title="Acesso somente de leitura">
          Você pode ver este registro, mas não editar.
        </Notice>
      </>
    );
  }

  const log = decryptLog(raw);
  const linked = log.type === "CONQUISTA" ? await findLinkedMilestone(log.childId, log.id) : null;

  return (
    <>
      <PageHeader title={`Editar ${opt.label.toLowerCase()}`} emoji={opt.emoji} back={back} />
      {log.type === "ALIMENTACAO" && (
        <p className="text-[0.85rem] text-muted mb-4">
          Para mudar a situação de um alimento (aceita, experimentando, recusa), use a lista de seletividade alimentar.
        </p>
      )}
      <LogForm
        type={raw.type}
        childId={raw.child.id}
        childName={childCallName(raw.child)}
        initial={log}
        linkedMilestone={
          linked
            ? // Título automático ("Conquista: Sono") fica em branco para acompanhar a área se ela mudar.
              { title: linked.title === defaultMilestoneTitle(linked.area) ? "" : linked.title, area: linked.area }
            : null
        }
      />
    </>
  );
}
