import { notFound, redirect } from "next/navigation";
import { getChildren, requireFamily } from "@/lib/access";
import { Notice, PageHeader } from "@/components/ui";
import { EventForm } from "@/components/agenda/event-form";
import { updateEvent } from "@/actions/agenda";
import { loadContactOptions, loadFamilyEvent } from "../../_lib/data";
import { childSelectOptions, valuesFromEvent } from "../../_lib/form";

export const metadata = { title: "Editar compromisso" };

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireFamily();
  const { id } = await params;
  if (!ctx.canEdit) redirect(`/agenda/${encodeURIComponent(id)}`);
  const event = await loadFamilyEvent(ctx.family.id, id);
  if (!event) notFound();

  const [children, contactOptions] = await Promise.all([getChildren(ctx.family.id), loadContactOptions(ctx.family.id)]);
  // Se a criança do compromisso foi arquivada, ela continua na lista para não mudar sem querer.
  const childList =
    event.child && !children.some((c) => c.id === event.child?.id)
      ? [...children, { ...event.child, archivedAt: event.child.archivedAt ?? new Date() }]
      : children;

  return (
    <>
      <PageHeader title="Editar compromisso" back={`/agenda/${event.id}`} backLabel="Compromisso" />
      {event.recurrence !== "NONE" && (
        <Notice title="Este compromisso se repete" className="mb-5">
          O que você mudar aqui vale para <strong>todas as datas</strong> — as que já passaram e as próximas. Se a
          terapia mudou de dia ou de horário só daqui para frente, é melhor voltar e usar “Parar de repetir a partir de
          hoje” e depois “Duplicar” para criar o novo horário. Assim o histórico de presença fica certinho.
        </Notice>
      )}
      <EventForm
        action={updateEvent}
        values={{ ...valuesFromEvent(event), id: event.id }}
        childOptions={childSelectOptions(childList)}
        contactOptions={contactOptions}
        submitLabel="Salvar alterações"
      />
    </>
  );
}
