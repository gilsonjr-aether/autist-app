import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActiveChild } from "@/lib/access";
import { decryptOpt } from "@/lib/crypto";
import { Card, Chip, HealthDisclaimer, List, Notice, PageHeader, Stat } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit, SubmitButton } from "@/components/submit-button";
import { DoseButtons, SlotStateChip, UndoDoseButton } from "@/components/saude/dose-buttons";
import { deleteMedication, setMedicationActive } from "@/actions/saude";
import {
  addDays,
  formatDate,
  formatDayMonth,
  formatTime,
  formatWeekdayShort,
  parseLocalDate,
  relativeDayLabel,
  toLocalDateInput,
  todayKey,
} from "@/lib/dates";
import {
  DOSE_BACKFILL_DAYS,
  MED_PRESCRIBED_NOTICE,
  adherenceText,
  adherenceTone,
  clampFromKey,
  doseHistory,
  doseKey,
  isOngoing,
  medicationAdherence,
  skippedText,
  slotState,
  timesLabel,
  type Adherence,
} from "@/lib/medications";
import { loadDoses, loadMedication, loadMemberNames } from "../../_lib/data";

export const metadata = { title: "Remédio" };

const HISTORY_DAYS = 14;

function InfoRow({ emoji, label, children }: { emoji: string; label: string; children: React.ReactNode }) {
  return (
    <div className="row !items-start">
      <span className="avatar !w-8 !h-8 text-base" aria-hidden="true">
        {emoji}
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-[0.75rem] text-muted">{label}</div>
        <div className="text-[0.95rem]">{children}</div>
      </div>
    </div>
  );
}

/** "1 de 1 dose dada · 1 não dada" / "Nenhuma dose prevista". */
function adherenceSub(a: Adherence): string {
  return [adherenceText(a), a.expected ? skippedText(a.skipped) : ""].filter(Boolean).join(" · ");
}

type SearchParams = Promise<{ salvo?: string; encerrada?: string; reativada?: string; horarios?: string }>;

export default async function MedicationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const { ctx, child } = await requireActiveChild();
  const { id } = await params;
  const sp = await searchParams;
  const med = await loadMedication(child.id, id);
  if (!med) notFound();

  const now = new Date();
  const today = todayKey(now);
  const todayStart = parseLocalDate(today);
  const from30 = addDays(todayStart, -29);
  const from7 = addDays(todayStart, -6);
  const tomorrow = addDays(todayStart, 1);
  const [doses, names] = await Promise.all([
    loadDoses(child.id, [med.id], from30, tomorrow),
    loadMemberNames(ctx.family.id),
  ]);
  // Mesma regra do relatório: dias antes do cadastro e horários ainda dentro da folga não contam.
  const a7 = medicationAdherence(med, doses, from7, tomorrow, now);
  const a30 = medicationAdherence(med, doses, from30, tomorrow, now);
  const doseByKey = new Map(doses.map((d) => [doseKey(d.medicationId, d.scheduledAt), d]));

  const historyFrom = clampFromKey(toLocalDateInput(addDays(todayStart, -(HISTORY_DAYS - 1))), med.startDate);
  const historyTo = med.endDate && toLocalDateInput(med.endDate) < today ? toLocalDateInput(med.endDate) : today;
  const history = doseHistory(med, doses, historyFrom, historyTo, now);
  const oldestEditable = toLocalDateInput(addDays(todayStart, -DOSE_BACKFILL_DAYS));

  const ongoing = isOngoing(med, today);
  const notes = decryptOpt(med.notes);
  const period = [
    med.startDate ? `Desde ${formatDate(med.startDate)}` : null,
    med.endDate ? `${ongoing ? "até" : "terminou em"} ${formatDate(med.endDate)}` : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <>
      <PageHeader
        back="/saude/medicacoes"
        backLabel="Medicações"
        title={med.name}
        emoji="💊"
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>{med.dosage}</span>
            {ongoing ? <Chip tone="pos">Em uso</Chip> : <Chip>Encerrado</Chip>}
          </span>
        }
      />

      <div className="space-y-7">
        {sp.salvo && !sp.horarios && <Notice tone="pos" title="Pronto, remédio salvo!">Os horários já aparecem no painel de Saúde.</Notice>}
        {sp.salvo && sp.horarios && (
          <Notice tone="pos" title="Pronto, horários atualizados!">
            Os horários novos valem a partir de {med.startDate ? formatDate(med.startDate) : "hoje"}. Os dias anteriores ficaram
            guardados com os horários antigos e as doses marcadas, em “Encerradas” na lista de medicações.
          </Notice>
        )}
        {sp.encerrada && (
          <Notice tone="pos" title="Remédio encerrado.">
            Ele sai da lista do dia. O histórico de doses continua guardado aqui.
          </Notice>
        )}
        {sp.reativada && (
          <Notice tone="pos" title="Remédio reativado.">
            Os horários voltam a aparecer no painel de Saúde. O período anterior continua guardado, com o histórico de doses.
          </Notice>
        )}

        <Notice tone="warn">{MED_PRESCRIBED_NOTICE}</Notice>

        <List title="Receita">
          <InfoRow emoji="⏰" label="Horários">
            {timesLabel(med.times)}
          </InfoRow>
          <InfoRow emoji="🗓️" label="Período">
            {period || "Sem data de início ou fim"}
          </InfoRow>
          {med.prescriber && (
            <InfoRow emoji="🩺" label="Quem prescreveu">
              {med.prescriber}
            </InfoRow>
          )}
          {notes && (
            <InfoRow emoji="📝" label="Observações (só a família vê)">
              <span className="whitespace-pre-wrap break-words">{notes}</span>
            </InfoRow>
          )}
        </List>

        {ctx.canEdit && (
          <div className="grid grid-cols-2 gap-2">
            <Link href={`/saude/medicacoes/${med.id}/editar`} className="btn btn-secondary">
              <Icon name="pencil" size={18} /> Editar
            </Link>
            <ActionForm action={setMedicationActive} className="contents">
              <input type="hidden" name="childId" value={child.id} />
              <input type="hidden" name="id" value={med.id} />
              <input type="hidden" name="active" value={ongoing ? "0" : "1"} />
              {ongoing ? (
                <ConfirmSubmit
                  className="btn btn-secondary w-full"
                  message="Encerrar este remédio? Ele sai da lista do dia a partir de amanhã. O histórico fica guardado. Lembre: só pare um remédio com orientação de quem prescreveu."
                >
                  <Icon name="check" size={18} /> Encerrar
                </ConfirmSubmit>
              ) : (
                <SubmitButton className="btn btn-secondary w-full" pendingLabel="Reativando…">
                  <Icon name="repeat" size={18} /> Reativar
                </SubmitButton>
              )}
            </ActionForm>
          </div>
        )}

        {med.times.length > 0 && (
          <section aria-labelledby="adesao" className="space-y-2">
            <h2 id="adesao" className="section-title">
              Doses dadas
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <Stat
                label="Últimos 7 dias"
                value={a7.pct === null ? "—" : `${a7.pct}%`}
                sub={adherenceSub(a7)}
                tone={adherenceTone(a7.pct)}
              />
              <Stat
                label="Últimos 30 dias"
                value={a30.pct === null ? "—" : `${a30.pct}%`}
                sub={adherenceSub(a30)}
                tone={adherenceTone(a30.pct)}
              />
            </div>
          </section>
        )}

        {med.times.length === 0 ? (
          <Card>
            <p className="text-[0.95rem] text-muted">
              Este remédio não tem horário fixo, então não aparece na lista do dia. Se a receita tiver horários, adicione em
              “Editar”.
            </p>
          </Card>
        ) : (
          <section aria-labelledby="historico" className="space-y-2">
            <h2 id="historico" className="section-title">
              Histórico recente
            </h2>
            {history.length === 0 ? (
              <Card>
                <p className="text-[0.95rem] text-muted">Ainda não há horários passados para mostrar.</p>
              </Card>
            ) : (
              <div className="space-y-4">
                {history.map((day) => {
                  const date = parseLocalDate(day.dayKey);
                  const rel = relativeDayLabel(date, now);
                  const editable = ctx.canEdit && day.dayKey >= oldestEditable;
                  return (
                    <div key={day.dayKey} className="list">
                      <div className="row !min-h-0 !py-2 text-[0.8rem] font-semibold text-muted">
                        {rel}
                        {rel !== formatWeekdayShort(date) ? ` · ${formatWeekdayShort(date)}` : ` · ${formatDayMonth(date)}`}
                      </div>
                      {day.slots.map((s) => {
                        const dose = doseByKey.get(doseKey(med.id, s.scheduledAt));
                        const who = dose?.authorId ? names.get(dose.authorId) : undefined;
                        const meta = [
                          dose?.status === "DADA" && dose.givenAt && day.dayKey === today ? `marcada às ${formatTime(dose.givenAt)}` : null,
                          who ? `por ${who}` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ");
                        const ref = { childId: child.id, medicationId: med.id, day: day.dayKey, time: s.time };
                        const label = `${rel} às ${s.time}`;
                        return (
                          <div key={s.time} className="row flex-col !items-stretch !gap-2">
                            <div className="flex items-center gap-3">
                              <span className="num font-semibold w-14 shrink-0">{s.time}</span>
                              <span className="flex-1 min-w-0 text-[0.8rem] text-muted truncate">{meta}</span>
                              <SlotStateChip state={slotState(s.scheduledAt, s.status, now)} />
                              {editable && s.status && <UndoDoseButton slot={ref} label={`Desfazer marcação de ${label}`} />}
                            </div>
                            {editable && !s.status && <DoseButtons slot={ref} label={`Dose de ${label}`} />}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
            <p className="section-footer">
              Mostra os últimos {HISTORY_DAYS} dias. Esqueceu de marcar? Dá para marcar doses dos últimos {DOSE_BACKFILL_DAYS} dias.
            </p>
          </section>
        )}

        {ctx.canEdit && (
          <section aria-labelledby="gerenciar" className="space-y-2">
            <h2 id="gerenciar" className="section-title">
              Gerenciar
            </h2>
            <ActionForm action={deleteMedication} className="space-y-2">
              <input type="hidden" name="childId" value={child.id} />
              <input type="hidden" name="id" value={med.id} />
              <ConfirmSubmit
                className="btn btn-danger w-full"
                message="Excluir este remédio e TODO o histórico de doses dele? Se ele só parou, prefira “Encerrar” para guardar o histórico."
              >
                <Icon name="trash" size={18} /> Excluir remédio
              </ConfirmSubmit>
            </ActionForm>
            <p className="section-footer">Cadastrou por engano? Exclua. Se o tratamento terminou, use “Encerrar” para manter o histórico.</p>
          </section>
        )}

        <HealthDisclaimer />
      </div>
    </>
  );
}
