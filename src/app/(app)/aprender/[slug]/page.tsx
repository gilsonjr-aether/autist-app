import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireFamily } from "@/lib/access";
import { HealthDisclaimer, List, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ContentBlocks } from "@/components/content/content-blocks";
import { SourcesList } from "@/components/content/sources-list";
import { PrintButton } from "@/components/content/print-button";
import { getArticle, otherArticles, readingMinutes } from "@/lib/content/articles";
import { EDUCATIONAL_NOTE } from "@/lib/content/types";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  return { title: getArticle(slug)?.title ?? "Aprender" };
}

export default async function ArticlePage({ params }: { params: Params }) {
  await requireFamily();
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) notFound();
  const more = otherArticles(article.slug, 3);

  return (
    <>
      <PageHeader
        back="/aprender"
        backLabel="Aprender"
        title={article.title}
        emoji={article.emoji}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <span>{readingMinutes(article)} min de leitura</span>
            <span className="chip !whitespace-normal">{EDUCATIONAL_NOTE}</span>
          </span>
        }
      />

      <div className="space-y-7">
        <article className="card p-5 sm:p-6 prose-ca">
          <ContentBlocks blocks={article.blocks} />
        </article>

        <section aria-labelledby="procurar-ajuda">
          <h2 id="procurar-ajuda" className="section-title">
            Quando procurar ajuda
          </h2>
          <div className="notice notice-warn">
            <ul className="space-y-2">
              {article.seekHelp.map((item, i) => (
                <li key={i} className="flex gap-2.5 text-[0.95rem] leading-snug">
                  <span aria-hidden="true" className="shrink-0">
                    •
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <SourcesList sources={article.sources} note={`${EDUCATIONAL_NOTE}. Baseado em orientações de consenso das fontes acima.`} />

        <HealthDisclaimer className="mx-1" />

        <PrintButton label="Imprimir ou salvar este texto" />

        <div className="no-print">
          <List title="Leia também">
            {more.map((a) => (
              <Link key={a.slug} href={`/aprender/${a.slug}`} className="row">
                <span className="avatar" aria-hidden="true">
                  {a.emoji}
                </span>
                <span className="flex-1 min-w-0 leading-snug">{a.title}</span>
                <Icon name="chevronRight" size={16} stroke={2.2} className="chev" />
              </Link>
            ))}
          </List>
        </div>
      </div>
    </>
  );
}
