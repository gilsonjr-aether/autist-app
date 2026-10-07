import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getChildren, requireFamily } from "@/lib/access";
import { decryptOpt } from "@/lib/crypto";
import { PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit } from "@/components/submit-button";
import { ContactForm } from "@/components/saude/contact-form";
import { deleteContact } from "@/actions/saude";
import { loadContact } from "../../../_lib/data";

export const metadata = { title: "Editar contato" };

export default async function EditContactPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireFamily();
  const { id } = await params;
  if (!ctx.canEdit) redirect("/saude/equipe");
  const contact = await loadContact(ctx.family.id, id);
  if (!contact) notFound();

  const children = await getChildren(ctx.family.id);
  const options = children.map((c) => ({ id: c.id, label: c.nickname || c.name }));
  // Contato ligado a uma criança arquivada: mantém a opção para não mudar sem querer.
  if (contact.childId && !options.some((o) => o.id === contact.childId)) {
    const archived = await prisma.child.findFirst({
      where: { id: contact.childId, familyId: ctx.family.id },
      select: { id: true, name: true, nickname: true },
    });
    if (archived) options.push({ id: archived.id, label: `${archived.nickname || archived.name} (arquivada)` });
  }

  return (
    <>
      <PageHeader title="Editar contato" emoji="👥" back="/saude/equipe" backLabel="Equipe" />
      <div className="space-y-8">
        <ContactForm
          childOptions={options}
          values={{
            id: contact.id,
            name: contact.name,
            kind: contact.kind,
            childId: contact.childId ?? "",
            phone: contact.phone ?? "",
            email: contact.email ?? "",
            address: contact.address ?? "",
            notes: decryptOpt(contact.notes) ?? "",
            isEmergency: contact.isEmergency,
          }}
        />
        <section aria-labelledby="excluir-contato" className="space-y-2">
          <h2 id="excluir-contato" className="section-title">
            Excluir
          </h2>
          <ActionForm action={deleteContact} className="space-y-2">
            <input type="hidden" name="id" value={contact.id} />
            <ConfirmSubmit
              className="btn btn-danger w-full"
              message="Excluir este contato? Compromissos ligados a ele continuam na agenda, só sem o nome do profissional."
            >
              <Icon name="trash" size={18} /> Excluir contato
            </ConfirmSubmit>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
