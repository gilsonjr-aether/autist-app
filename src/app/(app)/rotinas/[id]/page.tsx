import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireFamily } from "@/lib/access";
import { formatTime, relativeDayLabel } from "@/lib/dates";
import {
  FIRST_THEN_LABELS,
  childDisplayName,
  completionsLabel,
  firstParam,
  isRoutineKind,
  isRoutinePeriod,
  isSafeId,
  kindOption,
  periodOption,
  recentWindowStart,
  stepCountLabel,
} from "@/lib/routines";
import { Card, List, Notice, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ConfirmSubmit, SubmitButton } from "@/components/submit-button";
import { RoutineForm } from "@/components/rotinas/routine-form";
import { deleteRoutine, duplicateRoutine } from "@/actions/rotinas";

export const metadata = { title: "Rotina" };

export default async function RoutinePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ modelo?: string | string[]; copia?: string | string[] }>;
}) {
  const ctx = await requireFamily();
  const { id } = await params;
  const sp = await searchParams;
  if (!isSafeId(id)) notFound();

  const routine = await prisma.routine.findFirst({
    where: { id, child: { familyId: ctx.family.id } },
    include: {
      steps: { orderBy: { position: "asc" } },
      child: { select: { id: true, name: true, nickname: true } },
    },
  });
  if (!routine) notFound();

  const now = new Date();
  const [recent, lastRun] = await Promise.all([
    prisma.routineRun.count({ where: { routineId: routine.id, completedAt: { gte: recentWindowStart(now) } } }),
    prisma.routineRun.findFirst({
      where: { routineId: routine.id },
      orderBy: { completedAt: "desc" },
      select: { completedAt: true },
    }),
  ]);

  const name = childDisplayName(routine.child);
  const kind = isRoutineKind(routine.kind) ? routine.kind : "ROTINA";
  const kindOpt = kindOption(kind);
  const fromTemplate = firstParam(sp.modelo) === "1";
  const isCopy = firstParam(sp.copia) === "1";

  return (
    <>
      <PageHeader
        title={routine.title}
        emoji={routine.emoji}
        back="/rotinas"
        backLabel="Rotinas"
        subtitle={`${kindOpt.label} · para ${name}`}
      />

      <div className="space-y-7">
        {fromTemplate && (
          <Notice tone="pos" title={`Modelo copiado para ${name}!`} className="toast">
            Deixe do jeito de {name}: troque palavras e emojis, mude a ordem, apague ou acrescente passos. Depois toque em
            “Salvar alterações”. Se já estiver bom, pode abrir com a criança agora.
          </Notice>
        )}
        {isCopy && (
          <Notice tone="pos" title="Cópia criada" className="toast">
            Mude o nome e ajuste os passos desta cópia. A rotina original continua igual.
          </Notice>
        )}

        <div className="grid grid-cols-2 gap-2">
          <Link href={`/rotina/${routine.id}`} className="btn">
            <span aria-hidden="true">▶</span> Abrir com a criança
          </Link>
          <Link href={`/rotinas/${routine.id}/imprimir`} className="btn btn-secondary">
            <Icon name="printer" size={18} /> Imprimir
          </Link>
        </div>

        <p className="text-[0.9rem] text-muted -mt-4 ml-1">
          {completionsLabel(kind, recent)}
          {lastRun && (
            <>
              {" · "}
              Última vez: {relativeDayLabel(lastRun.completedAt, now).toLowerCase()} às {formatTime(lastRun.completedAt)}
            </>
          )}
        </p>

        {ctx.canEdit ? (
          <>
            <section aria-labelledby="editar" className="space-y-2">
              <h2 id="editar" className="section-title">
                Editar
              </h2>
              <div className="card p-4 sm:p-5">
                <RoutineForm
                  routineId={routine.id}
                  childName={name}
                  initial={{
                    title: routine.title,
                    kind,
                    period: isRoutinePeriod(routine.period) ? routine.period : "QUALQUER",
                    emoji: routine.emoji,
                    steps: routine.steps.map((s) => ({ emoji: s.emoji, text: s.text, minutes: s.minutes })),
                  }}
                />
              </div>
            </section>

            <section aria-labelledby="gerenciar" className="space-y-3">
              <h2 id="gerenciar" className="section-title">
                Gerenciar
              </h2>
              <Card>
                <p className="text-[0.9rem] text-muted mb-3">
                  Quer uma versão parecida (para outro dia da semana, por exemplo)? Duplique e ajuste a cópia.
                </p>
                <form action={duplicateRoutine}>
                  <input type="hidden" name="id" value={routine.id} />
                  <SubmitButton className="btn btn-secondary w-full" pendingLabel="Duplicando…">
                    <Icon name="plusCircle" size={18} /> Duplicar rotina
                  </SubmitButton>
                </form>
              </Card>
              <form action={deleteRoutine}>
                <input type="hidden" name="id" value={routine.id} />
                <ConfirmSubmit
                  className="btn btn-danger w-full"
                  message="Excluir esta rotina? Os passos e o histórico de conclusões também serão apagados."
                >
                  <Icon name="trash" size={18} /> Excluir rotina
                </ConfirmSubmit>
              </form>
            </section>
          </>
        ) : (
          <>
            <List
              title={kind === "HISTORIA" ? "Páginas" : kind === "PRIMEIRO_DEPOIS" ? "Cartões" : "Passos"}
              footer={`${stepCountLabel(kind, routine.steps.length)} · ${periodOption(routine.period).label}`}
            >
              {routine.steps.map((s, i) => (
                <div key={s.id} className="row">
                  <span className="avatar !text-[1.4rem]" aria-hidden="true">
                    {s.emoji}
                  </span>
                  <span className="flex-1 min-w-0 break-words">
                    {kind === "PRIMEIRO_DEPOIS" ? <strong>{FIRST_THEN_LABELS[i]}: </strong> : <span className="text-muted num">{i + 1}. </span>}
                    {s.text}
                  </span>
                  {s.minutes ? <span className="chip">{s.minutes} min</span> : null}
                </div>
              ))}
            </List>
            <Notice tone="warn" title="Acesso somente de leitura">
              Você pode abrir esta rotina com a criança e imprimir, mas não editar.
            </Notice>
          </>
        )}
      </div>
    </>
  );
}
