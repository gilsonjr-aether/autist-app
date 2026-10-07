import Link from "next/link";
import { requireFamily } from "@/lib/access";
import { Card, EmptyState, List, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ARTICLES, readingMinutes, searchArticles } from "@/lib/content/articles";
import { EDUCATIONAL_NOTE } from "@/lib/content/types";

export const metadata = { title: "Aprender" };

const QUERY_MAX = 80;

function readQuery(raw: string | string[] | undefined): string {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return (v ?? "").trim().slice(0, QUERY_MAX);
}

export default async function LearnPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  await requireFamily();
  const q = readQuery((await searchParams).q);
  const results = searchArticles(q);

  return (
    <>
      <PageHeader
        title="Aprender"
        emoji="📚"
        subtitle="Textos curtos e práticos para o dia a dia com a sua criança. Leia no seu tempo."
      />

      <div className="space-y-7">
        <form role="search" action="/aprender" method="get" className="flex gap-2">
          <label htmlFor="busca" className="sr-only">
            Buscar texto pelo título
          </label>
          <input
            id="busca"
            name="q"
            type="search"
            className="input flex-1"
            placeholder="Buscar pelo título (ex.: sono)"
            defaultValue={q}
            maxLength={QUERY_MAX}
            autoComplete="off"
            enterKeyHint="search"
          />
          <button type="submit" className="btn btn-secondary shrink-0" aria-label="Buscar">
            <Icon name="search" size={18} />
            <span className="hidden sm:inline">Buscar</span>
          </button>
        </form>

        {q ? (
          <p className="text-[0.9rem] text-muted -mt-4 ml-1" role="status">
            {results.length === 0
              ? `Nenhum texto com “${q}” no título.`
              : `${results.length} ${results.length === 1 ? "texto encontrado" : "textos encontrados"} para “${q}”.`}{" "}
            <Link href="/aprender" className="link">
              Ver todos
            </Link>
          </p>
        ) : null}

        {results.length === 0 ? (
          <Card>
            <EmptyState
              emoji="🔎"
              action={
                <Link href="/aprender" className="btn btn-tinted">
                  Ver os {ARTICLES.length} textos
                </Link>
              }
            >
              Tente outra palavra, como “crise”, “escola”, “sono” ou “comunicação”.
            </EmptyState>
          </Card>
        ) : (
          <List title={q ? "Resultados" : "Textos"} footer={EDUCATIONAL_NOTE}>
            {results.map((a) => (
              <Link key={a.slug} href={`/aprender/${a.slug}`} className="row !items-start">
                <span className="avatar" aria-hidden="true">
                  {a.emoji}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-medium leading-snug">{a.title}</span>
                  <span className="block text-[0.82rem] text-muted mt-0.5 leading-snug">{a.summary}</span>
                  <span className="block text-[0.75rem] text-muted mt-1">
                    <span aria-hidden="true">⏱️ </span>
                    {readingMinutes(a)} min de leitura
                  </span>
                </span>
                <Icon name="chevronRight" size={16} stroke={2.2} className="chev self-center" />
              </Link>
            ))}
          </List>
        )}

        <List title="Também pode ajudar">
          <Link href="/sinais" className="row">
            <span className="avatar" aria-hidden="true">
              🔍
            </span>
            <span className="flex-1 min-w-0">
              <span className="block font-medium">Sinais de alerta no desenvolvimento</span>
              <span className="block text-[0.8rem] text-muted">Lista por idade para levar ao pediatra</span>
            </span>
            <Icon name="chevronRight" size={16} stroke={2.2} className="chev" />
          </Link>
          <Link href="/direitos" className="row">
            <span className="avatar" aria-hidden="true">
              ⚖️
            </span>
            <span className="flex-1 min-w-0">
              <span className="block font-medium">Guia de direitos</span>
              <span className="block text-[0.8rem] text-muted">O que a lei garante e como pedir</span>
            </span>
            <Icon name="chevronRight" size={16} stroke={2.2} className="chev" />
          </Link>
        </List>
      </div>
    </>
  );
}
