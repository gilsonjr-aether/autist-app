import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getActiveChild, requireFamily } from "@/lib/access";
import { Card, List, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { LegalNotice } from "@/components/content/legal-notice";
import { PrintButton } from "@/components/content/print-button";
import { RightProgressForm } from "@/components/content/right-progress-form";
import { RightStatusChip } from "@/components/content/right-status-chip";
import { SourcesList } from "@/components/content/sources-list";
import { REVIEW_NOTE } from "@/lib/content/types";
import { getRight } from "@/lib/content/rights";
import { lettersForRight } from "@/lib/content/letters";
import { getArticle, type Article } from "@/lib/content/articles";
import { formatDate } from "@/lib/dates";
import { childCallName, loadRightProgress } from "../_lib/data";

type Params = Promise<{ key: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { key } = await params;
  return { title: getRight(key)?.title ?? "Direito" };
}

function Section({ id, title, children, className = "" }: { id: string; title: string; children: React.ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={className}>
      <h2 id={id} className="section-title">
        {title}
      </h2>
      {children}
    </section>
  );
}

function BulletCard({ items, marker = "•" }: { items: readonly string[]; marker?: string }) {
  return (
    <div className="card p-4">
      <ul className="space-y-2.5">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2.5 text-[0.95rem] leading-snug">
            <span aria-hidden="true" className="text-muted shrink-0">
              {marker}
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function RightPage({ params }: { params: Params }) {
  const ctx = await requireFamily();
  const { key } = await params;
  const right = getRight(key);
  if (!right) notFound();

  const child = await getActiveChild(ctx);
  const progress = child ? await loadRightProgress(child.id, right.key, ctx.canEdit) : null;
  const name = child ? childCallName(child) : null;
  const letters = lettersForRight(right.key);
  const articles = (right.relatedArticles ?? []).map((slug) => getArticle(slug)).filter((a): a is Article => Boolean(a));
  const status = progress?.status ?? "NAO_INICIADO";

  return (
    <>
      <PageHeader back="/direitos" backLabel="Direitos" title={right.title} emoji={right.emoji} subtitle={right.summary} />

      <div className="space-y-7">
        {child && name && (
          <div className="no-print flex flex-wrap items-center gap-2 -mt-2">
            <span className="text-[0.85rem] text-muted">Pedido de {name}:</span>
            <RightStatusChip status={status} />
            <a href="#acompanhamento" className="link text-[0.85rem]">
              {ctx.canEdit ? "Atualizar" : "Ver"}
            </a>
          </div>
        )}

        <Section id="quem" title="Quem tem direito">
          <Card>
            <p className="text-[0.95rem] leading-relaxed">{right.whoCanGet}</p>
          </Card>
        </Section>

        <Section id="passos" title="Passo a passo">
          <ol className="card p-4 space-y-3.5">
            {right.steps.map((step, i) => (
              <li key={i} className="flex gap-3 text-[0.95rem] leading-snug">
                <span
                  className="num shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-[0.85rem] font-bold"
                  style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <span className="pt-0.5">
                  <span className="sr-only">Passo {i + 1}: </span>
                  {step}
                </span>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="documentos" title="Documentos para separar">
          <BulletCard items={right.documents} marker="☐" />
        </Section>

        <Section id="onde" title="Onde pedir">
          <Card>
            <p className="text-[0.95rem] leading-relaxed">{right.whereToGo}</p>
          </Card>
        </Section>

        <Section id="negaram" title="Se negarem">
          <BulletCard items={right.ifDenied} marker="→" />
          <LegalNotice compact className="mt-2 mx-1" />
        </Section>

        {right.goodToKnow && right.goodToKnow.length > 0 && (
          <Section id="bom-saber" title="Bom saber">
            <BulletCard items={right.goodToKnow} marker="💡" />
          </Section>
        )}

        <Section id="base-legal" title="Base legal">
          <Card>
            <p className="text-[0.9rem] leading-relaxed">{right.legalBasis}</p>
          </Card>
        </Section>

        <section id="acompanhamento" aria-labelledby="acompanhamento-titulo" className="no-print scroll-mt-4">
          <h2 id="acompanhamento-titulo" className="section-title">
            {name ? `Acompanhamento de ${name}` : "Acompanhamento"}
          </h2>
          <div className="card p-4 sm:p-5">
            {!child || !name ? (
              <div className="space-y-3">
                <p className="text-[0.95rem]">
                  Cadastre a criança para guardar aqui a situação do pedido, o número de protocolo e suas anotações.
                </p>
                {ctx.canEdit && (
                  <Link href="/crianca/nova" className="btn btn-tinted">
                    <Icon name="plusCircle" size={18} /> Cadastrar a criança
                  </Link>
                )}
              </div>
            ) : ctx.canEdit ? (
              <div className="space-y-3">
                {progress && (
                  <p className="text-[0.8rem] text-muted">Última atualização em {formatDate(progress.updatedAt)}.</p>
                )}
                <RightProgressForm
                  key={child.id}
                  childId={child.id}
                  childName={name}
                  rightKey={right.key}
                  initial={progress ? { status: progress.status, protocol: progress.protocol, notes: progress.notes } : null}
                />
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-[0.95rem]">Situação:</span>
                  <RightStatusChip status={status} />
                </div>
                {progress && <p className="text-[0.8rem] text-muted">Atualizado em {formatDate(progress.updatedAt)}.</p>}
                <p className="text-[0.85rem] text-muted">
                  Números de protocolo e anotações aparecem só para quem registra e edita na família.
                </p>
              </div>
            )}
          </div>
        </section>

        {letters.length > 0 && (
          <div className="no-print">
            <List title="Modelos de documento para este pedido">
              {letters.map((l) => (
                <Link key={l.key} href={`/direitos/modelos/${l.key}`} className="row">
                  <span className="avatar" aria-hidden="true">
                    {l.emoji}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-medium leading-snug">{l.title}</span>
                    <span className="block text-[0.8rem] text-muted">{l.audience}</span>
                  </span>
                  <Icon name="chevronRight" size={16} stroke={2.2} className="chev" />
                </Link>
              ))}
            </List>
          </div>
        )}

        {(articles.length > 0 || (right.appLinks?.length ?? 0) > 0) && (
          <div className="no-print">
            <List title="Veja também">
              {articles.map((a) => (
                <Link key={a.slug} href={`/aprender/${a.slug}`} className="row">
                  <span className="avatar" aria-hidden="true">
                    {a.emoji}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block leading-snug">{a.title}</span>
                    <span className="block text-[0.8rem] text-muted">Aprender</span>
                  </span>
                  <Icon name="chevronRight" size={16} stroke={2.2} className="chev" />
                </Link>
              ))}
              {(right.appLinks ?? []).map((l) => (
                <Link key={l.href} href={l.href} className="row">
                  <span className="avatar" aria-hidden="true">
                    <Icon name="link" size={18} />
                  </span>
                  <span className="flex-1 min-w-0 leading-snug">{l.label}</span>
                  <Icon name="chevronRight" size={16} stroke={2.2} className="chev" />
                </Link>
              ))}
            </List>
          </div>
        )}

        <SourcesList sources={right.sources} note={REVIEW_NOTE} />

        <PrintButton label="Imprimir este guia" />

        <LegalNotice className="no-print" />
      </div>
    </>
  );
}
