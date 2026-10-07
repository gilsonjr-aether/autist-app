import { LinkRow, ProgressBar } from "@/components/ui";
import type { FirstSteps } from "@/lib/home-logic";

/** "Primeiros passos": o que falta para deixar o app pronto, com barra de progresso. */
export function FirstStepsCard({ fs }: { fs: FirstSteps }) {
  if (!fs.visible) return null;
  // O que falta fazer primeiro; o que já foi feito vai para o fim, apagadinho.
  const ordered = [...fs.steps.filter((s) => !s.done), ...fs.steps.filter((s) => s.done)];
  const intro =
    fs.done === 0
      ? "Comece por aqui. Cada passo leva poucos minutos, no seu tempo."
      : fs.total - fs.done <= 2
        ? "Quase lá! Falta pouco para deixar tudo pronto."
        : "Bom começo! Continue quando puder.";

  return (
    <section aria-labelledby="primeiros-passos-title">
      <div className="flex items-end justify-between gap-2 mb-2">
        <h2 id="primeiros-passos-title" className="section-title !mb-0">
          Primeiros passos
        </h2>
        <span className="text-[0.8rem] text-muted num mr-1" aria-hidden="true">
          {fs.done} de {fs.total}
        </span>
      </div>
      <div className="list">
        <div className="px-4 pt-3.5 pb-3.5" style={{ borderBottom: "1px solid var(--separator)" }}>
          <p className="text-[0.9rem] mb-2.5">{intro}</p>
          <ProgressBar pct={fs.pct} />
          <span className="sr-only">
            {fs.done} de {fs.total} passos feitos.
          </span>
        </div>
        {ordered.map((s) =>
          s.done ? (
            <div key={s.key} className="row text-muted">
              <span className="avatar" aria-hidden="true">
                ✅
              </span>
              <span className="flex-1 min-w-0">
                <span className="block truncate line-through">{s.title}</span>
              </span>
              <span className="sr-only">Feito.</span>
            </div>
          ) : (
            <LinkRow key={s.key} href={s.href} emoji={s.emoji} title={s.title} subtitle={s.hint} />
          )
        )}
      </div>
    </section>
  );
}
