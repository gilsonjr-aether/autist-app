import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireFamily } from "@/lib/access";
import { FIRST_THEN_LABELS, childDisplayName, isSafeId, kindOption, stepCountLabel } from "@/lib/routines";
import { Notice, PageHeader } from "@/components/ui";
import { PrintButton } from "@/components/rotinas/print-button";

export const metadata = { title: "Imprimir rotina" };

/* Cartões grandes para recortar: tracejado, sem sombra, sem quebrar no meio da página. */
const PRINT_CSS = `
.rc-grid { display: grid; gap: 0.75rem; grid-template-columns: repeat(2, minmax(0, 1fr)); }
@media (min-width: 640px) { .rc-grid.rc-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.rc-card {
  position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 0.6rem; text-align: center; padding: 1rem 0.75rem; min-height: 11rem;
  border: 2px dashed var(--muted); border-radius: 18px; background: var(--card);
  break-inside: avoid; page-break-inside: avoid;
}
.rc-num { position: absolute; top: 0.45rem; left: 0.65rem; font-size: 0.85rem; font-weight: 700; color: var(--muted); }
.rc-label { font-size: 0.85rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--accent); }
.rc-emoji { font-size: 4rem; line-height: 1; }
.rc-text { font-size: 1.15rem; font-weight: 700; line-height: 1.25; overflow-wrap: anywhere; }
.rc-story .rc-card { min-height: 14rem; }
.rc-story .rc-text { font-size: 1.25rem; font-weight: 600; }
.rc-ft .rc-card { min-height: 16rem; }
.rc-ft .rc-emoji { font-size: 5.5rem; }
@media print {
  @page { margin: 12mm; }
  .rc-grid { gap: 5mm; grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
  .rc-grid.rc-3 { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; }
  .rc-card { border-color: #777 !important; background: #fff !important; min-height: 55mm; color: #000; }
  .rc-story .rc-card { min-height: 70mm; }
  .rc-ft .rc-card { min-height: 90mm; }
  .rc-num, .rc-label { color: #444 !important; }
  .rc-head { margin-bottom: 6mm; }
}
`;

export default async function PrintRoutinePage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireFamily();
  const { id } = await params;
  if (!isSafeId(id)) notFound();

  const routine = await prisma.routine.findFirst({
    where: { id, child: { familyId: ctx.family.id } },
    include: {
      steps: { orderBy: { position: "asc" } },
      child: { select: { name: true, nickname: true } },
    },
  });
  if (!routine) notFound();

  const name = childDisplayName(routine.child);
  const story = routine.kind === "HISTORIA";
  const firstThen = routine.kind === "PRIMEIRO_DEPOIS";
  const gridClass = `rc-grid ${story ? "rc-story" : firstThen ? "rc-ft" : "rc-3"}`;

  return (
    <>
      <style>{PRINT_CSS}</style>
      <div className="no-print">
        <PageHeader
          title="Imprimir"
          back={`/rotinas/${routine.id}`}
          backLabel={routine.title}
          subtitle={`${stepCountLabel(routine.kind, routine.steps.length)} em cartões para recortar.`}
        />
        <div className="space-y-3 mb-6">
          <PrintButton />
          <Notice>
            Dica: imprima em papel mais grosso ou plastifique com fita larga. Recorte nas linhas tracejadas e prenda com velcro
            ou ímã, na altura dos olhos de {name}. No celular, escolha “Salvar como PDF” para guardar ou mandar para a escola.
          </Notice>
        </div>
      </div>

      <article aria-label={`Cartões da rotina ${routine.title}`}>
        <header className="rc-head mb-4 flex items-center gap-3">
          <span className="text-5xl leading-none" aria-hidden="true">
            {routine.emoji}
          </span>
          <div className="min-w-0">
            <h1 className="page-title break-words">{routine.title}</h1>
            <p className="text-muted">
              {kindOption(routine.kind).label} · {name}
            </p>
          </div>
        </header>

        <ol className={gridClass}>
          {routine.steps.map((s, i) => (
            <li key={s.id} className="rc-card">
              {firstThen ? (
                <span className="rc-label">{FIRST_THEN_LABELS[i] ?? ""}</span>
              ) : (
                <span className="rc-num" aria-hidden="true">
                  {i + 1}
                </span>
              )}
              <span className="rc-emoji" aria-hidden="true">
                {s.emoji}
              </span>
              <span className="rc-text">{s.text}</span>
              {s.minutes ? <span className="text-[0.85rem] text-muted">⏱️ {s.minutes} min</span> : null}
            </li>
          ))}
        </ol>
      </article>
    </>
  );
}
