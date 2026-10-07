import type { Source } from "@/lib/content/types";

/**
 * "Fontes": links oficiais que embasam o conteúdo, com o aviso de revisão.
 * Os links abrem em outra aba (sites do governo e de entidades médicas).
 */
export function SourcesList({
  sources,
  note,
  title = "Fontes",
}: {
  sources: readonly Source[];
  note: string;
  title?: string;
}) {
  return (
    <section aria-label={title}>
      <h2 className="section-title">{title}</h2>
      <div className="card p-4">
        <ul className="space-y-2 text-[0.9rem]">
          {sources.map((s) => (
            <li key={s.url} className="flex gap-2">
              <span aria-hidden="true" className="text-muted">
                🔗
              </span>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="link break-words min-w-0">
                {s.label}
                <span className="sr-only"> (abre em outra aba)</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="text-[0.8rem] text-muted mt-3">{note}</p>
      </div>
    </section>
  );
}
