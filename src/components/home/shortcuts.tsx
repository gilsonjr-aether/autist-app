import Link from "next/link";
import { shortcutsFor } from "@/lib/home-logic";

/** Atalhos grandes da tela inicial. Quem só visualiza vê só os de leitura. */
export function Shortcuts({ canEdit }: { canEdit: boolean }) {
  const items = shortcutsFor(canEdit);
  return (
    <section aria-labelledby="atalhos-title">
      <h2 id="atalhos-title" className="section-title">
        {canEdit ? "Registrar e abrir" : "Atalhos"}
      </h2>
      <div className={`grid gap-2 ${items.length > 2 ? "grid-cols-3" : "grid-cols-2"}`}>
        {items.map((s) => (
          <Link key={s.href} href={s.href} className="tile">
            <span className="emoji" aria-hidden="true">
              {s.emoji}
            </span>
            <span className="text-[0.9rem] leading-tight">{s.label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
