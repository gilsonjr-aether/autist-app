import Link from "next/link";
import { SCALES, scaleOption } from "@/lib/selfcare";
import { formatTime } from "@/lib/dates";
import { Icon } from "@/components/icons";
import type { CheckinValues } from "./checkin-form";

/** Resumo do check-in já feito hoje, com a opção de refazer. */
export function CheckinSummary({ checkin, at }: { checkin: CheckinValues; at: Date }) {
  const rows = SCALES.map((s) => ({ scale: s, option: scaleOption(s, checkin[s.key]) })).filter((r) => r.option);
  return (
    <section aria-labelledby="checkin-hoje" className="space-y-2">
      <div className="flex items-end justify-between gap-2">
        <h2 id="checkin-hoje" className="section-title !mb-0">
          Seu check-in de hoje
        </h2>
        <span className="text-[0.8rem] text-muted mr-1">às {formatTime(at)}</span>
      </div>
      <div className="card p-4 space-y-4">
        <ul className="grid grid-cols-2 gap-2">
          {rows.map(({ scale, option }) => (
            <li key={scale.key} className="rounded-2xl px-3 py-2.5 flex items-center gap-2.5" style={{ background: "var(--fill)" }}>
              <span className="text-2xl leading-none" aria-hidden="true">
                {option!.emoji}
              </span>
              <span className="min-w-0">
                <span className="block text-[0.75rem] text-muted">{scale.short}</span>
                <span className="block font-semibold text-[0.92rem] leading-tight">{option!.label}</span>
              </span>
            </li>
          ))}
        </ul>
        {checkin.note && (
          <div>
            <p className="text-[0.75rem] text-muted mb-1">O que você escreveu (só você vê)</p>
            <p className="text-[0.95rem] whitespace-pre-wrap break-words">{checkin.note}</p>
          </div>
        )}
        <Link href="/cuidar?refazer=1#checkin" className="btn btn-secondary w-full">
          <Icon name="repeat" size={18} /> Refazer o check-in
        </Link>
      </div>
    </section>
  );
}
