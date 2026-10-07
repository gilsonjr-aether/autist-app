import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getActiveChild, requireFamily } from "@/lib/access";
import { List, Notice, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { LetterEditor } from "@/components/content/letter-editor";
import { getLetter } from "@/lib/content/letters";
import { getRight, type RightGuide } from "@/lib/content/rights";
import { childCallName, letterDataFor, missingForLetter } from "../../_lib/data";

type Params = Promise<{ key: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { key } = await params;
  return { title: getLetter(key)?.title ?? "Modelo de documento" };
}

export default async function LetterPage({ params }: { params: Params }) {
  const ctx = await requireFamily();
  const { key } = await params;
  const letter = getLetter(key);
  if (!letter) notFound();

  const child = await getActiveChild(ctx);
  const data = letterDataFor(ctx, child, letter);
  const text = letter.build(data);
  const missing = ctx.canEdit && child ? missingForLetter(letter, data) : [];
  const rights = letter.rights.map((k) => getRight(k)).filter((r): r is RightGuide => Boolean(r));

  return (
    <>
      <div className="no-print">
        <PageHeader
          back="/direitos/modelos"
          backLabel="Modelos"
          title={letter.title}
          emoji={letter.emoji}
          subtitle={`${letter.audience}. ${letter.description}`}
        />
      </div>

      <div className="space-y-6">
        <div className="no-print">
          <Notice tone="warn" title="Modelo de apoio: revise antes de enviar">
            Confira os dados, complete os espaços em branco e tire o que não quiser compartilhar. Para casos de negativa,
            procure a Defensoria Pública, que atende de graça quem não pode pagar advogado.
          </Notice>
        </div>

        {!ctx.canEdit && (
          <div className="no-print">
            <Notice title="Modelo sem dados da criança">
              Você tem acesso somente de leitura. Os modelos são preenchidos e assinados pela família responsável.
            </Notice>
          </div>
        )}

        {ctx.canEdit && !child && (
          <div className="no-print">
            <Notice>
              Sem criança cadastrada, os dados dela ficam em branco para completar.{" "}
              <Link href="/crianca/nova" className="link">
                Cadastrar a criança
              </Link>
            </Notice>
          </div>
        )}

        {missing.length > 0 && child && (
          <div className="no-print">
            <Notice>
              Para preencher mais campos automaticamente, complete na ficha de {childCallName(child)}: {missing.join(", ")}.{" "}
              <Link href="/crianca/editar" className="link">
                Completar a ficha
              </Link>
            </Notice>
          </div>
        )}

        <LetterEditor key={`${letter.key}:${child?.id ?? "sem-crianca"}`} initialText={text} />

        <section aria-labelledby="como-entregar" className="no-print">
          <h2 id="como-entregar" className="section-title">
            Como entregar
          </h2>
          <div className="card p-4">
            <ul className="space-y-2.5">
              {letter.tips.map((tip, i) => (
                <li key={i} className="flex gap-2.5 text-[0.95rem] leading-snug">
                  <span aria-hidden="true" className="text-muted shrink-0">
                    ✓
                  </span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {rights.length > 0 && (
          <div className="no-print">
            <List title="Entenda o direito">
              {rights.map((r) => (
                <Link key={r.key} href={`/direitos/${r.key}`} className="row">
                  <span className="avatar" aria-hidden="true">
                    {r.emoji}
                  </span>
                  <span className="flex-1 min-w-0 leading-snug">{r.title}</span>
                  <Icon name="chevronRight" size={16} stroke={2.2} className="chev" />
                </Link>
              ))}
            </List>
          </div>
        )}
      </div>
    </>
  );
}
