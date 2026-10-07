import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { MOODS } from "@/lib/constants";
import { quickMood } from "@/actions/diario";

/**
 * "Como está <nome> agora?" — cinco rostinhos; cada toque grava um registro
 * de humor com o horário de agora. Só aparece para quem pode editar.
 */
export function QuickMood({ childId, childName, back = "/diario" }: { childId: string; childName: string; back?: "/" | "/diario" }) {
  return (
    <section aria-labelledby="quick-mood-title">
      <h2 id="quick-mood-title" className="display text-lg mb-2 ml-1">
        Como está {childName} agora?
      </h2>
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {MOODS.map((m) => (
          <form key={m.value} action={quickMood}>
            <input type="hidden" name="childId" value={childId} />
            <input type="hidden" name="mood" value={m.value} />
            <input type="hidden" name="voltar" value={back} />
            <SubmitButton
              className="card w-full min-h-[78px] flex flex-col items-center justify-center gap-1 px-1 text-[0.7rem] font-medium leading-tight cursor-pointer active:scale-[0.97] transition-transform disabled:opacity-50"
              pendingLabel="⏳"
            >
              <span className="text-[1.9rem] leading-none" aria-hidden="true">
                {m.emoji}
              </span>
              <span>{m.label}</span>
            </SubmitButton>
          </form>
        ))}
      </div>
      <p className="text-[0.78rem] text-muted mt-1.5 ml-1">
        Um toque registra o humor com o horário de agora.{" "}
        <Link href="/diario/novo?tipo=HUMOR" className="link">
          Registrar com anotação ou outro horário
        </Link>
      </p>
    </section>
  );
}
