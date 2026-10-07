import { redirect } from "next/navigation";
import { getChildren, requireActiveChild } from "@/lib/access";
import { Notice, PageHeader } from "@/components/ui";
import { EventForm, type EventFormValues } from "@/components/agenda/event-form";
import { createEvent } from "@/actions/agenda";
import { FAMILY_SCOPE, resolveStartKey } from "@/lib/agenda-view";
import { todayKey } from "@/lib/dates";
import { loadContactOptions, loadFamilyEvent } from "../_lib/data";
import { childSelectOptions, valuesFromEvent } from "../_lib/form";

export const metadata = { title: "Novo compromisso" };

type SearchParams = Promise<{ data?: string | string[]; copiar?: string | string[] }>;

export default async function NewEventPage({ searchParams }: { searchParams: SearchParams }) {
  const { ctx, child } = await requireActiveChild();
  if (!ctx.canEdit) redirect("/agenda");
  const sp = await searchParams;
  const today = todayKey();
  const date = resolveStartKey(sp.data, today);

  const [children, contactOptions, source] = await Promise.all([
    getChildren(ctx.family.id),
    loadContactOptions(ctx.family.id),
    typeof sp.copiar === "string" ? loadFamilyEvent(ctx.family.id, sp.copiar) : Promise.resolve(null),
  ]);

  // Duplicar: copia tudo, menos a data (e o fim da repetição), que a pessoa escolhe de novo.
  // Criança arquivada no original → vai para a criança ativa.
  const copiedChildId = source?.childId ?? null;
  const values: EventFormValues = source
    ? valuesFromEvent(source, {
        date,
        recurrenceUntil: "",
        childId:
          copiedChildId === null ? FAMILY_SCOPE : children.some((c) => c.id === copiedChildId) ? copiedChildId : child.id,
      })
    : {
        title: "",
        type: "TERAPIA",
        childId: child.id,
        date,
        time: "",
        allDay: false,
        durationMin: "",
        location: "",
        contactId: "",
        recurrence: "NONE",
        recurrenceUntil: "",
        remindMin: "60",
        notes: "",
      };

  return (
    <>
      <PageHeader
        title={source ? "Duplicar compromisso" : "Novo compromisso"}
        back={source ? `/agenda/${source.id}` : "/agenda"}
        backLabel={source ? "Compromisso" : "Agenda"}
        subtitle={
          source
            ? "Copiamos os dados. Confira a data e o horário antes de salvar."
            : "Terapia, consulta, escola, exame ou qualquer coisa que precise lembrar."
        }
      />
      {source && source.recurrence !== "NONE" && (
        <Notice className="mb-5">
          Se este novo compromisso vai <strong>substituir</strong> o antigo (mudou o dia ou o horário), volte ao
          compromisso antigo e toque em “Parar de repetir a partir de hoje”.
        </Notice>
      )}
      <EventForm
        action={createEvent}
        values={values}
        childOptions={childSelectOptions(children)}
        contactOptions={contactOptions}
        submitLabel="Salvar compromisso"
      />
    </>
  );
}
