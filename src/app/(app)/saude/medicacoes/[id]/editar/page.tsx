import { notFound, redirect } from "next/navigation";
import { requireActiveChild } from "@/lib/access";
import { decryptOpt } from "@/lib/crypto";
import { PageHeader } from "@/components/ui";
import { MedicationForm } from "@/components/saude/medication-form";
import { sortTimes } from "@/lib/medications";
import { toLocalDateInput } from "@/lib/dates";
import { loadMedication } from "../../../_lib/data";

export const metadata = { title: "Editar remédio" };

export default async function EditMedicationPage({ params }: { params: Promise<{ id: string }> }) {
  const { ctx, child } = await requireActiveChild();
  const { id } = await params;
  if (!ctx.canEdit) redirect(`/saude/medicacoes/${encodeURIComponent(id)}`);
  const med = await loadMedication(child.id, id);
  if (!med) notFound();

  return (
    <>
      <PageHeader title="Editar remédio" emoji="💊" back={`/saude/medicacoes/${med.id}`} backLabel={med.name} />
      <MedicationForm
        childId={child.id}
        values={{
          id: med.id,
          name: med.name,
          dosage: med.dosage,
          times: sortTimes(med.times),
          prescriber: med.prescriber ?? "",
          startDate: med.startDate ? toLocalDateInput(med.startDate) : "",
          endDate: med.endDate ? toLocalDateInput(med.endDate) : "",
          notes: decryptOpt(med.notes) ?? "",
          active: med.active,
        }}
      />
    </>
  );
}
