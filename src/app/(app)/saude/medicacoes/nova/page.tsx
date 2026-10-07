import { requireActiveChild } from "@/lib/access";
import { Notice, PageHeader } from "@/components/ui";
import { MedicationForm } from "@/components/saude/medication-form";
import { callName } from "@/lib/crianca-profile";
import { todayKey } from "@/lib/dates";

export const metadata = { title: "Novo remédio" };

export default async function NewMedicationPage() {
  const { ctx, child } = await requireActiveChild();
  const name = callName(child);

  if (!ctx.canEdit) {
    return (
      <>
        <PageHeader title="Novo remédio" back="/saude/medicacoes" backLabel="Medicações" />
        <Notice tone="warn" title="Acesso somente de leitura">
          Você pode ver os remédios de {name}, mas não cadastrar. Se precisar, peça para a pessoa responsável pela família mudar o
          seu acesso.
        </Notice>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Novo remédio" emoji="💊" back="/saude/medicacoes" backLabel="Medicações" subtitle={`Para ${name}.`} />
      <MedicationForm
        childId={child.id}
        values={{ name: "", dosage: "", times: [], prescriber: "", startDate: todayKey(), endDate: "", notes: "", active: true }}
      />
    </>
  );
}
