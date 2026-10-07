import Link from "next/link";
import type { Block } from "@/lib/content/types";
import { Icon } from "@/components/icons";

/**
 * Converte os blocos de um artigo em elementos React. Todo texto entra como
 * texto (o React escapa), nunca como HTML — nada de dangerouslySetInnerHTML.
 * Use dentro de um contêiner com a classe `prose-ca`.
 */
export function ContentBlocks({ blocks }: { blocks: readonly Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.type) {
          case "h2":
            return <h2 key={i}>{b.text}</h2>;
          case "p":
            return <p key={i}>{b.text}</p>;
          case "ul":
            return (
              <ul key={i}>
                {b.items.map((item, j) => (
                  <li key={j}>{item}</li>
                ))}
              </ul>
            );
          case "tip":
            return (
              <aside key={i} className="notice my-4" aria-label={b.title ?? "Dica"}>
                <p className="!mb-0">
                  <span aria-hidden="true">💡 </span>
                  <strong>{b.title ?? "Dica"}:</strong> {b.text}
                </p>
              </aside>
            );
          case "cta":
            return (
              <p key={i} className="no-print">
                <Link href={b.href} className="btn btn-tinted !no-underline whitespace-normal text-center">
                  {b.label}
                  <Icon name="chevronRight" size={16} stroke={2.2} />
                </Link>
              </p>
            );
        }
      })}
    </>
  );
}
