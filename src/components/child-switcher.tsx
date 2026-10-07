import Link from "next/link";
import { switchChild } from "@/actions/context";
import { ageLabel } from "@/lib/dates";
import { AutoCloseDetails } from "./auto-close-details";

type ChildLite = { id: string; name: string; nickname: string | null; emoji: string; color: string; birthDate: Date | null };

/** Pílula no topo com a criança ativa; abre a lista para trocar. Sem JS. */
export function ChildSwitcher({ active, all, canEdit }: { active: ChildLite | null; all: ChildLite[]; canEdit: boolean }) {
  if (!active) {
    return canEdit ? (
      <Link href="/crianca/nova" className="btn btn-sm btn-tinted">
        + Cadastrar criança
      </Link>
    ) : null;
  }
  const label = active.nickname || active.name;
  return (
    <AutoCloseDetails className="relative no-print">
      <summary
        className="inline-flex items-center gap-2 h-10 pl-1 pr-3 rounded-full"
        style={{ background: "var(--fill)" }}
        aria-label={`Criança ativa: ${label}. Toque para trocar.`}
      >
        <span
          className="w-8 h-8 rounded-full flex items-center justify-center text-lg"
          style={{ background: active.color + "33" }}
          aria-hidden="true"
        >
          {active.emoji}
        </span>
        <span className="font-semibold text-[0.95rem] max-w-[10rem] truncate">{label}</span>
        <span className="text-muted text-xs" aria-hidden="true">▾</span>
      </summary>
      <div className="absolute left-0 mt-2 z-50 w-64 list shadow-lg">
        {all.map((c) => (
          <form key={c.id} action={switchChild}>
            <input type="hidden" name="childId" value={c.id} />
            <button className="row" aria-current={c.id === active.id ? "true" : undefined}>
              <span className="avatar" style={{ background: c.color + "33" }} aria-hidden="true">
                {c.emoji}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block truncate font-medium">{c.nickname || c.name}</span>
                {c.birthDate && <span className="block text-[0.78rem] text-muted">{ageLabel(c.birthDate)}</span>}
              </span>
              {c.id === active.id && <span className="text-accent" aria-hidden="true">✓</span>}
            </button>
          </form>
        ))}
        {canEdit && (
          <Link href="/crianca/nova" className="row text-accent font-medium">
            + Adicionar outra criança
          </Link>
        )}
      </div>
    </AutoCloseDetails>
  );
}
