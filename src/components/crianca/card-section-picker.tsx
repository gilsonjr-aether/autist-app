"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CARD_SECTIONS, cardHref, type CardSectionKey } from "@/lib/crianca-card";

/**
 * Caixas para escolher o que vai no cartão. A escolha fica na URL
 * (?sem=alergias,contatos) — só os nomes das seções, nunca o conteúdo.
 * Use com key={hidden.join(",")} para sincronizar depois da navegação.
 */
export function CardSectionPicker({ hidden, empty }: { hidden: CardSectionKey[]; empty: CardSectionKey[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [hiddenNow, setHiddenNow] = useState(() => new Set<string>(hidden));
  const emptySet = new Set<string>(empty);

  function toggle(key: CardSectionKey, show: boolean) {
    const next = new Set(hiddenNow);
    if (show) next.delete(key);
    else next.add(key);
    setHiddenNow(next);
    startTransition(() => router.replace(cardHref(next), { scroll: false }));
  }

  return (
    <fieldset className="card p-4" aria-busy={pending}>
      <legend className="sr-only">O que mostrar no cartão</legend>
      <p className="font-semibold">O que mostrar no cartão</p>
      <p className="text-[0.85rem] text-muted mt-0.5 mb-3">
        Tire o que a pessoa não precisa saber. Para a festa de um amigo, por exemplo, talvez só contatos e o que acalma.
      </p>
      <div className="choices">
        {CARD_SECTIONS.map((s) => {
          const shown = !hiddenNow.has(s.key);
          const isEmpty = emptySet.has(s.key);
          return (
            <label key={s.key} className="choice">
              <input type="checkbox" checked={shown} onChange={(e) => toggle(s.key, e.target.checked)} />
              <span aria-hidden="true">{shown ? "✅" : "⬜"}</span>
              <span>
                {s.label}
                {isEmpty && <span className="text-muted font-normal"> (vazio)</span>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
