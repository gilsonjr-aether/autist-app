import type { Scale } from "@/lib/selfcare";

/**
 * Pergunta do check-in com 5 respostas em emoji, lado a lado (cabem numa
 * linha do celular). Radio de verdade por baixo: teclado e leitor de tela
 * funcionam como em qualquer formulário.
 */
export function ScaleField({ scale, defaultValue }: { scale: Scale; defaultValue?: number | null }) {
  const selected = defaultValue ? String(defaultValue) : undefined;
  return (
    <fieldset>
      <legend className="block font-semibold text-[1rem] mb-2 ml-0.5">
        {scale.question}
        {scale.optional && <span className="text-muted font-normal text-[0.85rem]"> (opcional)</span>}
      </legend>
      <div className="grid grid-cols-5 gap-1.5">
        {scale.options.map((o, i) => (
          <label key={o.value} className="choice choice-lg !min-w-0 !px-1 !gap-1 text-center leading-tight">
            <input
              type="radio"
              name={scale.key}
              value={o.value}
              defaultChecked={selected === o.value}
              required={!scale.optional && i === 0}
            />
            <span className="emoji" aria-hidden="true">
              {o.emoji}
            </span>
            <span className="text-[0.72rem]">{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
