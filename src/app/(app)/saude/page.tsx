import { docsNeedingAttention } from "@/lib/home-logic";
import Link from "next/link";
import { requireActiveChild } from "@/lib/access";
import { Card, EmptyState, HealthDisclaimer, List, PageHeader } from "@/components/ui";
import { DoseButtons, SlotStateChip, UndoDoseButton } from "@/components/saude/dose-buttons";
import { DocStatusChip } from "@/components/saude/doc-status-chip";
import { CONTACT_KINDS, DOC_KINDS, optionOf } from "@/lib/constants";
import { addDays, formatTime, formatWeekdayLong, parseLocalDate, todayKey } from "@/lib/dates";
import { docStatus, needsAttention, sortByUrgency } from "@/lib/documents";
import { doseKey, isOngoing, slotState, slotsForDay } from "@/lib/medications";
import { callName } from "@/lib/crianca-profile";
import { decryptOpt } from "@/lib/crypto";
import { countPendingQuestions, loadContacts, loadDocuments, loadDoses, loadMedications, loadPendingQuestions } from "./_lib/data";

export const metadata = { title: "Saúde" };

const DOCS_SHOWN = 5;
const QUESTIONS_SHOWN = 3;

function truncate(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

export default async function HealthPage() {
  const { ctx, child } = await requireActiveChild();
  const name = callName(child);
  const now = new Date();
  const today = todayKey(now);
  const todayStart = parseLocalDate(today);

  const [meds, docs, contacts, pendingCount, pending] = await Promise.all([
    loadMedications(child.id),
    loadDocuments(child.id),
    loadContacts(ctx.family.id),
    countPendingQuestions(child.id),
    loadPendingQuestions(child.id, QUESTIONS_SHOWN),
  ]);
  const slots = slotsForDay(meds, today);
  const doses = await loadDoses(
    child.id,
    [...new Set(slots.map((s) => s.medication.id))],
    todayStart,
    addDays(todayStart, 1)
  );
  const doseByKey = new Map(doses.map((d) => [doseKey(d.medicationId, d.scheduledAt), d]));
  const ongoing = meds.filter((m) => isOngoing(m, today));
  // documento vencido que já foi substituído por outro mais novo do mesmo tipo não gera alerta
  const attention = sortByUrgency(docsNeedingAttention(docs, now), now);
  const done = slots.filter((s) => doseByKey.has(s.key)).length;

  const tiles = [
    { href: "/saude/medicacoes", emoji: "💊", label: "Medicações", sub: ongoing.length ? `${ongoing.length} em uso` : "Nenhuma em uso" },
    { href: "/saude/documentos", emoji: "📄", label: "Documentos", sub: docs.length ? `${docs.length} ${docs.length === 1 ? "guardado" : "guardados"}` : "Laudo, receitas, CIPTEA" },
    { href: "/saude/equipe", emoji: "👥", label: "Equipe", sub: contacts.length ? `${contacts.length} ${contacts.length === 1 ? "contato" : "contatos"}` : "Terapeutas e médicos" },
    { href: "/saude/perguntas", emoji: "❓", label: "Perguntas", sub: pendingCount ? `${pendingCount} para a consulta` : "Para a próxima consulta" },
  ];

  return (
    <>
      <PageHeader title="Saúde" subtitle={`Remédios, documentos e a equipe de ${name}.`} />

      <div className="space-y-7">
        <section aria-labelledby="remedios-hoje">
          <div className="flex items-end justify-between gap-2 mb-2">
            <h2 id="remedios-hoje" className="section-title !mb-0">
              Remédios de hoje
            </h2>
            {slots.length > 0 && (
              <span className="text-[0.8rem] text-muted num mr-1">
                {`${done} de ${slots.length} ${slots.length === 1 ? "marcada" : "marcadas"}`}
              </span>
            )}
          </div>
          {meds.length === 0 ? (
            <Card>
              <EmptyState
                emoji="💊"
                action={
                  ctx.canEdit ? (
                    <Link href="/saude/medicacoes/nova" className="btn">
                      + Cadastrar remédio prescrito
                    </Link>
                  ) : undefined
                }
              >
                Se {name} toma algum remédio receitado, cadastre aqui com os horários da receita. Todo dia aparece a lista para
                marcar cada dose — e quem cuida junto vê na hora o que já foi dado.
              </EmptyState>
            </Card>
          ) : slots.length === 0 ? (
            <Card>
              <p className="text-[0.95rem] text-muted">
                Nenhum horário de remédio hoje, {formatWeekdayLong(now)}.{" "}
                <Link href="/saude/medicacoes" className="link">
                  Ver medicações
                </Link>
              </p>
            </Card>
          ) : (
            <div className="list">
              {slots.map((s) => {
                const dose = doseByKey.get(s.key);
                const state = slotState(s.scheduledAt, dose?.status, now);
                const ref = { childId: child.id, medicationId: s.medication.id, day: today, time: s.time };
                const label = `${s.medication.name} às ${s.time}`;
                return (
                  <div key={s.key} className="row flex-col !items-stretch !gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="num font-bold text-[1.05rem] w-14 shrink-0">{s.time}</span>
                      <Link href={`/saude/medicacoes/${s.medication.id}`} className="flex-1 min-w-0">
                        <span className="block font-medium truncate">{s.medication.name}</span>
                        <span className="block text-[0.8rem] text-muted truncate">
                          {s.medication.dosage}
                          {dose?.status === "DADA" && dose.givenAt && ` · marcada às ${formatTime(dose.givenAt)}`}
                        </span>
                      </Link>
                      <SlotStateChip state={state} />
                    </div>
                    {ctx.canEdit &&
                      (dose ? (
                        <div className="flex justify-end">
                          <UndoDoseButton slot={ref} label={`Desfazer marcação de ${label}`} />
                        </div>
                      ) : (
                        <DoseButtons slot={ref} label={`Dose de ${label}`} />
                      ))}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section aria-labelledby="atalhos">
          <h2 id="atalhos" className="sr-only">
            Áreas da saúde
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {tiles.map((t) => (
              <Link key={t.href} href={t.href} className="tile">
                <span className="emoji" aria-hidden="true">
                  {t.emoji}
                </span>
                <span>
                  <span className="block">{t.label}</span>
                  <span className="block text-[0.78rem] text-muted font-normal mt-0.5">{t.sub}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        {docs.length > 0 && (
          <List
            title="Documentos"
            action={
              <Link href="/saude/documentos" className="link text-[0.9rem] mr-1">
                Ver todos
              </Link>
            }
          >
            {attention.length === 0 ? (
              <div className="row text-[0.95rem]">
                <span aria-hidden="true">✅</span>
                <span className="text-muted">Nenhum documento vencido ou vencendo nos próximos 30 dias.</span>
              </div>
            ) : (
              attention.slice(0, DOCS_SHOWN).map((d) => {
                const st = docStatus(d.expiresAt, now);
                return (
                  <Link key={d.id} href="/saude/documentos" className="row">
                    <span className="avatar" aria-hidden="true">
                      {optionOf(DOC_KINDS, d.kind)?.emoji ?? "📎"}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block truncate">{d.title}</span>
                      <span className="block text-[0.8rem] text-muted truncate">{st.detail}</span>
                    </span>
                    <DocStatusChip status={st} />
                  </Link>
                );
              })
            )}
          </List>
        )}

        {pending.length > 0 && (
          <List
            title="Perguntas para a consulta"
            action={
              <Link href="/saude/perguntas" className="link text-[0.9rem] mr-1">
                Ver todas ({pendingCount})
              </Link>
            }
          >
            {pending.map((q) => {
              const kind = optionOf(CONTACT_KINDS, q.forKind);
              return (
                <Link key={q.id} href="/saude/perguntas" className="row">
                  <span className="avatar" aria-hidden="true">
                    {kind?.emoji ?? "❓"}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block truncate">{truncate(decryptOpt(q.text) ?? "", 90)}</span>
                    {kind && <span className="block text-[0.8rem] text-muted truncate">Para: {kind.label}</span>}
                  </span>
                </Link>
              );
            })}
          </List>
        )}

        <HealthDisclaimer />
      </div>
    </>
  );
}
