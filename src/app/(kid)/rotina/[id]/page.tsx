import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireFamily } from "@/lib/access";
import { childDisplayName, isRoutineKind, isSafeId } from "@/lib/routines";
import { KidPlayer } from "@/components/rotinas/kid-player";

export const metadata = { title: "Modo criança" };

export default async function KidRoutinePage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireFamily();
  const { id } = await params;
  if (!isSafeId(id)) notFound();

  const routine = await prisma.routine.findFirst({
    where: { id, child: { familyId: ctx.family.id } },
    select: {
      id: true,
      title: true,
      kind: true,
      emoji: true,
      child: { select: { name: true, nickname: true } },
      steps: { orderBy: { position: "asc" }, select: { id: true, emoji: true, text: true, minutes: true } },
    },
  });
  if (!routine) notFound();

  return (
    <KidPlayer
      routineId={routine.id}
      title={routine.title}
      emoji={routine.emoji}
      kind={isRoutineKind(routine.kind) ? routine.kind : "ROTINA"}
      steps={routine.steps}
      childName={childDisplayName(routine.child)}
      canRecord={ctx.canEdit}
      exitHref="/rotinas"
    />
  );
}
