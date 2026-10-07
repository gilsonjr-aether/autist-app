import { inlineParts, parseSummary } from "@/lib/report-utils";

/** Texto do resumo com IA em blocos (títulos, listas, parágrafos), sem HTML cru. */
export function SummaryText({ text }: { text: string }) {
  const blocks = parseSummary(text);
  return (
    <div className="space-y-2.5 text-[0.98rem] leading-relaxed">
      {blocks.map((b, i) => {
        if (b.kind === "heading") {
          return (
            <h3 key={i} className="font-semibold text-[1.02rem] pt-2 first:pt-0">
              <Inline text={b.text} />
            </h3>
          );
        }
        if (b.kind === "list") {
          const items = b.items.map((it, j) => (
            <li key={j}>
              <Inline text={it} />
            </li>
          ));
          return b.ordered ? (
            <ol key={i} className="list-decimal pl-5 space-y-1">
              {items}
            </ol>
          ) : (
            <ul key={i} className="list-disc pl-5 space-y-1">
              {items}
            </ul>
          );
        }
        return (
          <p key={i}>
            <Inline text={b.text} />
          </p>
        );
      })}
    </div>
  );
}

function Inline({ text }: { text: string }) {
  return (
    <>
      {inlineParts(text).map((part, i) => (part.strong ? <strong key={i}>{part.text}</strong> : <span key={i}>{part.text}</span>))}
    </>
  );
}
