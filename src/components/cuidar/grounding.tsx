import { GROUNDING_STEPS } from "@/lib/selfcare";

/** Aterramento 5-4-3-2-1: traz a atenção para o agora usando os sentidos. */
export function Grounding() {
  return (
    <ol className="space-y-2.5" aria-label="Passos do aterramento 5-4-3-2-1">
      {GROUNDING_STEPS.map((s) => (
        <li key={s.n} className="flex gap-3 items-start">
          <span
            className="num display shrink-0 w-11 h-11 rounded-full flex items-center justify-center text-[1.35rem]"
            style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
            aria-hidden="true"
          >
            {s.n}
          </span>
          <span className="min-w-0 pt-1">
            <span className="block font-semibold text-[1rem]">
              {s.n} {s.sense}
            </span>
            <span className="block text-[0.88rem] text-muted">{s.hint}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
