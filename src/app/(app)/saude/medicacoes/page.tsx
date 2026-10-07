import Link from "next/link";
import { requireActiveChild } from "@/lib/access";
import { Card, EmptyState, HealthDisclaimer, LinkRow, List, Notice, PageHeader, Stat } from "@/components/ui";
import { Icon } from "@/components/icons";
import { addDays, formatDate, parseLocalDate, toLocalDateInput, todayKey } from "@/lib/dates";
import {
  MED_PRESCRIBED_NOTICE,
  adherence,
  adherenceText,
  adherenceTone,
  isOngoing,
  timesLabel,
  type Adherence,
} from "@/lib/medications";
import { callName } from "@/lib/crianca-profile";
import { loadDoses, loadMedications } from "../_lib/data";

export const metadata = { title: "Medicações" };

function pctText(a: Adherence): string {
  return a.pct === null ? "—" : `${a.pct}%`;
}

export default async function MedicationsPage({ searchParams }: { searchParams: Promise<{ excluida?: string }> }) {
  const { ctx, child } = await requireActiveChild();
  const { excluida } = await searchParams;
  const name = callName(child);
  const now = new Date();
  const today = todayKey(now);
  const todayStart = parseLocalDate(today);
  const from30 = addDays(todayStart, -29);
  const from7 = addDays(todayStart, -6);
  // Até o fim de hoje: doses de hoje contam quando passam da folga ou já foram
  // marcadas. Mesma regra do relatório (medicationAdherence).
  const tomorrow = addDays(todayStart, 1);

  const meds = await loadMedications(child.id);
  const doses = await loadDoses(
    child.id,
    meds.map((m) => m.id),
    from30,
    tomorrow
  );
  const a7 = adherence(meds, doses, from7, tomorrow, now);
  const a30 = adherence(meds, doses, from30, tomorrow, now);
  const ongoing = meds.filter((m) => isOngoing(m, today));
  const ended = meds.filter((m) => !isOngoing(m, today));
  const hasSchedule = meds.some((m) => m.times.length > 0);

  return (
    <>
      <PageHeader
        title="Medicações"
        back="/saude"
        backLabel="Saúde"
        subtitle={`Remédios prescritos para ${name} e as doses de cada dia.`}
        action={
          ctx.canEdit && meds.length > 0 ? (
            <Link href="/saude/medicacoes/nova" className="btn">
              <Icon name="plus" size={18} stroke={2.2} /> Novo
            </Link>
          ) : undefined
        }
      />

      <div className="space-y-7">
        <Notice tone="warn" title="Importante">
          {MED_PRESCRIBED_NOTICE}
        </Notice>

        {excluida && <Notice tone="pos" title="Remédio excluído.">Ele e o histórico de doses saíram do app.</Notice>}

        {meds.length === 0 ? (
          <Card>
            <EmptyState
              emoji="💊"
              action={
                ctx.canEdit ? (
                  <Link href="/saude/medicacoes/nova" className="btn btn-lg">
                    + Cadastrar remédio prescrito
                  </Link>
                ) : undefined
              }
            >
              Cadastre aqui os remédios que o médico receitou para {name}, com os horários da receita. Assim dá para marcar cada
              dose, ver o que já foi dado hoje e levar o histórico para a consulta.
              {!ctx.canEdit && " Quando alguém da família cadastrar, aparece aqui."}
            </EmptyState>
          </Card>
        ) : (
          <>
            {hasSchedule && (
              <section aria-labelledby="adesao" className="space-y-2">
                <h2 id="adesao" className="section-title">
                  Doses dadas
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  <Stat label="Últimos 7 dias" value={pctText(a7)} sub={adherenceText(a7)} tone={adherenceTone(a7.pct)} />
                  <Stat label="Últimos 30 dias" value={pctText(a30)} sub={adherenceText(a30)} tone={adherenceTone(a30.pct)} />
                </div>
                <p className="section-footer">
                  Conta as doses marcadas como dadas sobre as previstas pelos horários, desde o dia em que o remédio foi
                  cadastrado aqui — a mesma conta do relatório. Horários sem marcação contam como não registrados — marque no
                  painel de Saúde todo dia para o número ficar fiel.
                </p>
              </section>
            )}

            <List
              title="Em uso"
              footer={hasSchedule && ongoing.length > 0 ? "A porcentagem ao lado é das doses dadas nos últimos 7 dias." : undefined}
            >
              {ongoing.length === 0 ? (
                <div className="row text-muted text-[0.95rem]">Nenhum remédio em uso agora.</div>
              ) : (
                ongoing.map((m) => {
                  const a = adherence([m], doses, from7, tomorrow, now);
                  const starts = m.startDate && toLocalDateInput(m.startDate) > today ? `Começa em ${formatDate(m.startDate)}` : null;
                  return (
                    <LinkRow
                      key={m.id}
                      href={`/saude/medicacoes/${m.id}`}
                      emoji="💊"
                      title={m.name}
                      subtitle={[m.dosage, timesLabel(m.times), starts].filter(Boolean).join(" · ")}
                      value={a.pct === null ? undefined : `${a.pct}%`}
                    />
                  );
                })
              )}
            </List>

            {ended.length > 0 && (
              <List title="Encerradas" footer="O histórico de doses dos remédios encerrados continua guardado.">
                {ended.map((m) => (
                  <LinkRow
                    key={m.id}
                    href={`/saude/medicacoes/${m.id}`}
                    emoji="📦"
                    title={<span className="text-muted">{m.name}</span>}
                    subtitle={[m.dosage, m.endDate ? `terminou em ${formatDate(m.endDate)}` : "encerrado"].join(" · ")}
                  />
                ))}
              </List>
            )}
          </>
        )}

        <HealthDisclaimer />
      </div>
    </>
  );
}
