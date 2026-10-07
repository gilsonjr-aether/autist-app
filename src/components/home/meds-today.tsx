import Link from "next/link";
import { LinkRow } from "@/components/ui";
import { DoseButtons, SlotStateChip } from "@/components/saude/dose-buttons";
import { dosesSummary } from "@/lib/home-logic";
import type { HomeDose } from "@/lib/home";

/**
 * "Remédios de hoje": horários previstos e o que já foi registrado.
 * Quem edita marca ali mesmo a dose que está na hora (ou atrasada); o resto
 * (outros dias, histórico) fica na Saúde.
 */
export function MedsToday({
  childId,
  today,
  doses,
  recorded,
  total,
  canEdit,
}: {
  childId: string;
  today: string;
  doses: HomeDose[];
  recorded: number;
  total: number;
  canEdit: boolean;
}) {
  return (
    <section aria-labelledby="remedios-title">
      <div className="flex items-end justify-between gap-2 mb-2">
        <h2 id="remedios-title" className="section-title !mb-0">
          Remédios de hoje
        </h2>
        {total > 0 && <span className="text-[0.8rem] text-muted num mr-1">{dosesSummary(recorded, total)}</span>}
      </div>
      {total === 0 ? (
        <div className="card p-4 text-[0.95rem] text-muted">
          Nenhum horário de remédio hoje.{" "}
          <Link href="/saude" className="link">
            Ver a saúde
          </Link>
        </div>
      ) : (
        <div className="list">
          {doses.map((d) => {
            const due = canEdit && !d.marked && (d.state === "AGORA" || d.state === "ATRASADA");
            return (
              <div key={d.key} className="row flex-col !items-stretch !gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="num font-bold text-[1.05rem] w-14 shrink-0">{d.time}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-medium truncate">{d.name}</span>
                    <span className="block text-[0.8rem] text-muted truncate">{d.dosage}</span>
                  </span>
                  <SlotStateChip state={d.state} />
                </div>
                {due && (
                  <DoseButtons slot={{ childId, medicationId: d.medicationId, day: today, time: d.time }} label={`Dose de ${d.name} às ${d.time}`} />
                )}
              </div>
            );
          })}
          <LinkRow href="/saude" title="Abrir a saúde" subtitle="Outras doses, histórico e documentos" />
        </div>
      )}
    </section>
  );
}
