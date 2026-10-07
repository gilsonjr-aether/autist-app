import { SubmitButton } from "@/components/submit-button";
import { templatesByKind, type RoutineTemplate } from "@/lib/routine-templates";
import { stepCountLabel } from "@/lib/routines";
import { createFromTemplate } from "@/actions/rotinas";

function TemplateCard({ template, childId }: { template: RoutineTemplate; childId: string }) {
  const firstThen = template.kind === "PRIMEIRO_DEPOIS";
  return (
    <div className="card p-4 flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="text-[2rem] leading-none mt-0.5" aria-hidden="true">
          {template.emoji}
        </span>
        <div className="min-w-0">
          <h4 className="font-semibold leading-snug">{template.title}</h4>
          <p className="text-[0.82rem] text-muted">{template.description}</p>
        </div>
      </div>
      <details>
        <summary className="text-[0.85rem] text-accent font-medium min-h-8 flex items-center gap-1">
          <span aria-hidden="true" className="text-lg tracking-wide truncate">
            {template.steps.map((s) => s.emoji).join(firstThen ? " ➜ " : " ")}
          </span>
          <span className="sr-only">Ver {firstThen ? "os cartões" : `os ${stepCountLabel(template.kind, template.steps.length)}`}</span>
        </summary>
        <ol className="mt-2 space-y-1 text-[0.88rem]">
          {template.steps.map((s, i) => (
            <li key={i} className="flex gap-2">
              <span aria-hidden="true">{s.emoji}</span>
              <span>
                {firstThen && <strong>{i === 0 ? "Primeiro: " : "Depois: "}</strong>}
                {s.text}
                {s.minutes ? <span className="text-muted"> · {s.minutes} min</span> : null}
              </span>
            </li>
          ))}
        </ol>
      </details>
      <form action={createFromTemplate} className="mt-auto">
        <input type="hidden" name="template" value={template.key} />
        <input type="hidden" name="childId" value={childId} />
        <SubmitButton className="btn btn-tinted w-full" pendingLabel="Criando…">
          Usar este modelo
        </SubmitButton>
      </form>
    </div>
  );
}

/** Galeria de modelos prontos, agrupada por tipo (cada grupo pode recolher). */
export function TemplateGallery({ childId, childName, expanded }: { childId: string; childName: string; expanded: boolean }) {
  return (
    <section aria-labelledby="modelos-titulo" id="modelos" className="space-y-3 scroll-mt-4">
      <div>
        <h2 id="modelos-titulo" className="section-title">
          Comece com um modelo
        </h2>
        <p className="text-[0.9rem] text-muted ml-1">
          Um toque cria uma cópia para {childName}. Depois é só ajustar: trocar palavras, emojis e a ordem.
        </p>
      </div>
      {templatesByKind().map((g) => (
        <details key={g.kind} className="group" open={expanded}>
          <summary className="list flex items-center gap-3 px-4 min-h-[52px] font-medium">
            <span className="flex-1">
              {g.title} <span className="text-muted font-normal">({g.items.length})</span>
            </span>
            <span className="text-muted text-sm transition-transform group-open:rotate-90" aria-hidden="true">
              ›
            </span>
          </summary>
          <div className="grid sm:grid-cols-2 gap-2 mt-2">
            {g.items.map((t) => (
              <TemplateCard key={t.key} template={t} childId={childId} />
            ))}
          </div>
        </details>
      ))}
    </section>
  );
}
