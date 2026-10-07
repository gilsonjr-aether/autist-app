import Link from "next/link";
import { requireActiveChild } from "@/lib/access";
import { decryptOpt } from "@/lib/crypto";
import { Card, Chip, EmptyState, HealthDisclaimer, Notice, PageHeader } from "@/components/ui";
import { PrintButton } from "@/components/crianca/print-button";
import { AnswerForm, DeleteQuestionButton, NewQuestionForm, ReopenButton } from "@/components/saude/question-forms";
import { CONTACT_KINDS, labelOf, optionOf } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { callName } from "@/lib/crianca-profile";
import { loadQuestions } from "../_lib/data";

export const metadata = { title: "Perguntas para a consulta" };

const ANSWERED_SHOWN = 30;

export default async function QuestionsPage({ searchParams }: { searchParams: Promise<{ para?: string | string[] }> }) {
  const { ctx, child } = await requireActiveChild();
  const { para } = await searchParams;
  const name = callName(child);
  const rows = await loadQuestions(child.id);
  const questions = rows.map((q) => ({ ...q, text: decryptOpt(q.text) ?? "", answer: decryptOpt(q.answer) }));
  const pendingAll = questions.filter((q) => !q.answeredAt);
  const answered = questions
    .filter((q) => q.answeredAt)
    .sort((a, b) => (b.answeredAt?.getTime() ?? 0) - (a.answeredAt?.getTime() ?? 0));

  // Filtro por profissional (só tipos que têm pergunta pendente)
  const kindsInUse = CONTACT_KINDS.filter((k) => pendingAll.some((q) => q.forKind === k.value));
  const filter = typeof para === "string" && kindsInUse.some((k) => k.value === para) ? para : null;
  const pending = filter ? pendingAll.filter((q) => q.forKind === filter || !q.forKind) : pendingAll;
  const filterLabel = filter ? labelOf(CONTACT_KINDS, filter) : null;

  return (
    <>
      <div className="no-print">
        <PageHeader
          title="Perguntas para a consulta"
          back="/saude"
          backLabel="Saúde"
          subtitle="Anote as dúvidas quando elas aparecem. Na consulta, é só abrir a lista."
          action={pending.length > 0 ? <PrintButton label="Imprimir" className="btn btn-secondary" /> : undefined}
        />
      </div>

      <div className="print-only mb-6">
        <h1 className="page-title">Perguntas para a consulta{filterLabel ? ` — ${filterLabel}` : ""}</h1>
        <p className="mt-1">
          {child.name} · {formatDate(new Date())}
        </p>
      </div>

      <div className="space-y-7">
        {ctx.canEdit && (
          <div className="no-print">
            <NewQuestionForm childId={child.id} defaultKind={filter ?? undefined} />
          </div>
        )}

        {kindsInUse.length > 1 && (
          <nav className="no-print flex flex-wrap gap-2" aria-label="Filtrar por profissional">
            <Link href="/saude/perguntas" className={`choice ${filter ? "" : "!bg-[var(--accent-soft)] !border-[var(--accent)]"}`} aria-current={filter ? undefined : "page"}>
              Todas
            </Link>
            {kindsInUse.map((k) => (
              <Link
                key={k.value}
                href={`/saude/perguntas?para=${k.value}`}
                className={`choice ${filter === k.value ? "!bg-[var(--accent-soft)] !border-[var(--accent)]" : ""}`}
                aria-current={filter === k.value ? "page" : undefined}
              >
                <span aria-hidden="true">{k.emoji}</span> {k.label}
              </Link>
            ))}
          </nav>
        )}

        <section aria-labelledby="pendentes">
          <h2 id="pendentes" className="section-title">
            Para perguntar {pending.length > 0 && `(${pending.length})`}
          </h2>
          {pending.length === 0 ? (
            <Card>
              <EmptyState emoji="💭">
                {pendingAll.length === 0
                  ? `Nenhuma pergunta pendente. Quando surgir uma dúvida sobre ${name} — sono, comportamento, remédio, escola — anote aqui para não esquecer na hora da consulta.`
                  : "Nenhuma pergunta pendente para este profissional."}
              </EmptyState>
            </Card>
          ) : (
            <ol className="list">
              {pending.map((q, i) => {
                const kind = optionOf(CONTACT_KINDS, q.forKind);
                return (
                  <li key={q.id} className="row flex-col !items-stretch !gap-2">
                    <div className="flex gap-3">
                      <span className="num font-bold text-muted w-6 shrink-0">{i + 1}.</span>
                      <div className="flex-1 min-w-0">
                        <p className="whitespace-pre-wrap break-words text-[1rem]">{q.text}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          {kind && (
                            <Chip tone="accent">
                              <span aria-hidden="true">{kind.emoji}</span> {kind.label}
                            </Chip>
                          )}
                          <span className="text-[0.75rem] text-muted">anotada em {formatDate(q.createdAt)}</span>
                        </div>
                        {q.answer && <p className="no-print text-[0.85rem] text-muted mt-1">Resposta anterior: {q.answer}</p>}
                      </div>
                    </div>
                    <div className="print-only h-14 border-b border-dashed border-gray-400" aria-hidden="true" />
                    {ctx.canEdit && (
                      <div className="no-print flex flex-wrap items-start gap-2 pl-9">
                        <AnswerForm childId={child.id} id={q.id} defaultAnswer={q.answer ?? undefined} />
                        <DeleteQuestionButton childId={child.id} id={q.id} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {answered.length > 0 && (
          <section aria-labelledby="respondidas" className="no-print">
            <h2 id="respondidas" className="section-title">
              Já respondidas ({answered.length})
            </h2>
            <div className="list">
              {answered.slice(0, ANSWERED_SHOWN).map((q) => {
                const kind = optionOf(CONTACT_KINDS, q.forKind);
                return (
                  <details key={q.id} className="row !block">
                    <summary className="flex items-center gap-3 min-h-[44px]">
                      <span aria-hidden="true">✅</span>
                      <span className="flex-1 min-w-0">
                        <span className="block truncate">{q.text}</span>
                        <span className="block text-[0.75rem] text-muted">
                          {kind ? `${kind.label} · ` : ""}respondida em {q.answeredAt ? formatDate(q.answeredAt) : ""}
                        </span>
                      </span>
                    </summary>
                    <div className="pt-2 pb-1 space-y-2">
                      <p className="whitespace-pre-wrap break-words text-[0.95rem]">{q.text}</p>
                      <div className="notice">
                        <p className="font-semibold mb-0.5">Resposta</p>
                        <p className="whitespace-pre-wrap break-words">{q.answer || "Sem resposta anotada."}</p>
                      </div>
                      {ctx.canEdit && (
                        <div className="flex flex-wrap gap-2">
                          <ReopenButton childId={child.id} id={q.id} />
                          <DeleteQuestionButton childId={child.id} id={q.id} />
                        </div>
                      )}
                    </div>
                  </details>
                );
              })}
            </div>
            {answered.length > ANSWERED_SHOWN && (
              <p className="section-footer">Mostrando as {ANSWERED_SHOWN} respondidas mais recentes.</p>
            )}
          </section>
        )}

        {!ctx.canEdit && pendingAll.length === 0 && answered.length === 0 && (
          <Notice>Quando alguém da família anotar perguntas, elas aparecem aqui.</Notice>
        )}

        <HealthDisclaimer className="no-print" />
      </div>
    </>
  );
}
