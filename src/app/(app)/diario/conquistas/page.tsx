import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireActiveChild } from "@/lib/access";
import { decryptOpt } from "@/lib/crypto";
import { MILESTONE_AREAS, optionOf } from "@/lib/constants";
import { formatDate, todayKey } from "@/lib/dates";
import { childCallName, groupByMonth, mergeConquests, one, plural } from "@/lib/diary";
import { authorLabels, byLine } from "@/lib/diary-data";
import { Card, ChoiceGroup, EmptyState, Field, Notice, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit, SubmitButton } from "@/components/submit-button";
import { Icon } from "@/components/icons";
import { addMilestone, deleteMilestone } from "@/actions/diario";

export const metadata = { title: "Conquistas" };

const CAP = 500;

export default async function ConquestsPage({ searchParams }: { searchParams: Promise<{ erro?: string | string[] }> }) {
  const { ctx, child } = await requireActiveChild();
  const { erro } = await searchParams;
  const name = childCallName(child);

  const [milestones, logs] = await Promise.all([
    prisma.milestone.findMany({
      where: { childId: child.id },
      orderBy: { achievedAt: "desc" },
      take: CAP,
      select: { id: true, achievedAt: true, title: true, area: true, note: true, logId: true },
    }),
    prisma.logEntry.findMany({
      where: { childId: child.id, type: "CONQUISTA" },
      orderBy: { occurredAt: "desc" },
      take: CAP,
      select: { id: true, occurredAt: true, note: true, authorId: true },
    }),
  ]);

  const items = mergeConquests(
    milestones.map((m) => ({ ...m, note: decryptOpt(m.note) })),
    logs.map((l) => ({ ...l, note: decryptOpt(l.note) }))
  );
  const months = groupByMonth(items);
  const authors = await authorLabels(ctx, logs.map((l) => l.authorId));
  const areaCounts = MILESTONE_AREAS.map((a) => ({ ...a, count: milestones.filter((m) => m.area === a.value).length })).filter(
    (a) => a.count > 0
  );

  return (
    <>
      <PageHeader
        title="Conquistas"
        emoji="⭐"
        back="/diario"
        backLabel="Diário"
        subtitle={`Cada passo de ${name} merece ser lembrado.`}
      />

      <div className="space-y-6">
        {one(erro) && (
          <Notice tone="warn">
            {one(erro) === "permissao"
              ? "Você não tem permissão para mudar os marcos."
              : "Não foi possível concluir agora. Tente de novo em instantes."}
          </Notice>
        )}

        {items.length > 0 && (
          <div className="card p-5 text-center" style={{ background: "color-mix(in srgb, var(--warn) 10%, var(--card))" }}>
            <div className="text-4xl" aria-hidden="true">
              🎉
            </div>
            <p className="display text-xl mt-2">{plural(items.length, "conquista registrada", "conquistas registradas")}</p>
            {milestones.length > 0 && (
              <p className="text-[0.9rem] text-muted mt-1">
                {plural(milestones.length, "marco do desenvolvimento", "marcos do desenvolvimento")}
              </p>
            )}
            {areaCounts.length > 0 && (
              <div className="flex flex-wrap justify-center gap-1.5 mt-3">
                {areaCounts.map((a) => (
                  <span key={a.value} className="chip">
                    <span aria-hidden="true">{a.emoji}</span> {a.label} · {a.count}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {ctx.canEdit && (
          <div className="grid grid-cols-1 gap-3">
            <Link href="/diario/novo?tipo=CONQUISTA" className="btn btn-lg w-full">
              <Icon name="star" size={20} /> Registrar conquista de hoje
            </Link>
            <details className="card">
              <summary className="row" style={{ borderRadius: "var(--radius)" }}>
                <span className="avatar" aria-hidden="true">
                  🏁
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-medium">Adicionar marco do desenvolvimento</span>
                  <span className="block text-[0.8rem] text-muted">Primeira palavra, primeiro passo, desfralde…</span>
                </span>
                <Icon name="chevronDown" size={16} stroke={2.2} className="chev" />
              </summary>
              <div className="px-4 pb-4 pt-2">
                <ActionForm action={addMilestone} resetOnSuccess className="space-y-3">
                  <div className="space-y-4">
                    <input type="hidden" name="childId" value={child.id} />
                    <Field label="Qual foi o marco?" htmlFor="ms-title">
                      <input
                        id="ms-title"
                        name="title"
                        className="input"
                        required
                        maxLength={120}
                        autoComplete="off"
                        placeholder="Ex.: Falou a primeira palavra"
                      />
                    </Field>
                    <ChoiceGroup legend="Área" name="area" options={MILESTONE_AREAS} required />
                    <Field label="Quando aconteceu?" htmlFor="ms-date" hint="Se não lembrar o dia exato, uma data aproximada serve.">
                      <input id="ms-date" name="date" type="date" className="input" required defaultValue={todayKey()} max={todayKey()} />
                    </Field>
                    <Field label="Quer contar como foi? (opcional)" htmlFor="ms-note" hint="Fica protegido com criptografia.">
                      <textarea id="ms-note" name="note" className="input" rows={3} maxLength={1000} />
                    </Field>
                    <SubmitButton className="btn w-full">Salvar marco</SubmitButton>
                  </div>
                </ActionForm>
              </div>
            </details>
          </div>
        )}

        {items.length === 0 ? (
          <div className="card">
            <EmptyState emoji="🌱">
              Ainda não há conquistas registradas. A primeira palavra, um banho sem choro, uma noite inteira dormindo, um
              alimento novo: tudo isso conta. Registrar ajuda a enxergar o quanto {name} já caminhou.
            </EmptyState>
          </div>
        ) : (
          months.map((m) => (
            <section key={m.month} aria-label={m.label}>
              <h2 className="section-title">{m.label}</h2>
              <ol className="space-y-2">
                {m.items.map((it) => {
                  if (it.kind === "milestone") {
                    const area = optionOf(MILESTONE_AREAS, it.area);
                    return (
                      <li key={`m-${it.id}`} className="card p-4">
                        <div className="flex items-start gap-3">
                          <span className="avatar" style={{ background: "color-mix(in srgb, var(--warn) 18%, transparent)" }} aria-hidden="true">
                            {area?.emoji ?? "⭐"}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold break-words">{it.title}</p>
                            <p className="text-[0.8rem] text-muted mt-0.5">
                              <span className="chip chip-warn mr-1.5">Marco · {area?.label ?? "Outro"}</span>
                              {formatDate(it.at)}
                            </p>
                            {it.note && it.note !== it.title && (
                              <p className="text-[0.9rem] mt-2 whitespace-pre-wrap break-words">{it.note}</p>
                            )}
                            <div className="flex flex-wrap items-center gap-3 mt-2">
                              {it.logId && (
                                <Link href={`/diario/${it.logId}`} className="link text-[0.85rem]">
                                  Ver registro
                                </Link>
                              )}
                              {ctx.canEdit && (
                                <form action={deleteMilestone}>
                                  <input type="hidden" name="id" value={it.id} />
                                  <ConfirmSubmit
                                    className="btn btn-sm btn-danger"
                                    message={
                                      it.logId
                                        ? "Excluir este marco? O registro de conquista no diário continua lá."
                                        : "Excluir este marco?"
                                    }
                                  >
                                    <Icon name="trash" size={15} /> Excluir marco
                                  </ConfirmSubmit>
                                </form>
                              )}
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  }
                  const by = byLine(authors, it.authorId);
                  return (
                    <li key={`l-${it.id}`}>
                      <Link href={`/diario/${it.id}`} className="card p-4 flex items-start gap-3">
                        <span className="avatar" aria-hidden="true">
                          ⭐
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block break-words">{it.note ?? "Conquista"}</span>
                          <span className="block text-[0.8rem] text-muted mt-0.5">
                            {formatDate(it.at)}
                            {by && ` · ${by}`}
                          </span>
                        </span>
                        <Icon name="chevronRight" size={16} stroke={2.2} className="chev mt-2" />
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))
        )}
      </div>
    </>
  );
}
