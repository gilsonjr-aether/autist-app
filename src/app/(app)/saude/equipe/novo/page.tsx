import { getChildren, requireFamily } from "@/lib/access";
import { Notice, PageHeader } from "@/components/ui";
import { ContactForm } from "@/components/saude/contact-form";
import { CONTACT_KINDS } from "@/lib/constants";

export const metadata = { title: "Novo contato" };

type SearchParams = Promise<{ tipo?: string | string[]; emergencia?: string | string[] }>;

export default async function NewContactPage({ searchParams }: { searchParams: SearchParams }) {
  const ctx = await requireFamily();
  const sp = await searchParams;

  if (!ctx.canEdit) {
    return (
      <>
        <PageHeader title="Novo contato" back="/saude/equipe" backLabel="Equipe" />
        <Notice tone="warn" title="Acesso somente de leitura">
          Você pode ver a equipe, mas não cadastrar. Se precisar, peça para a pessoa responsável pela família mudar o seu acesso.
        </Notice>
      </>
    );
  }

  const kind = typeof sp.tipo === "string" && CONTACT_KINDS.some((k) => k.value === sp.tipo) ? sp.tipo : "FONO";
  const children = await getChildren(ctx.family.id);

  return (
    <>
      <PageHeader title="Novo contato" emoji="👥" back="/saude/equipe" backLabel="Equipe" />
      <ContactForm
        childOptions={children.map((c) => ({ id: c.id, label: c.nickname || c.name }))}
        values={{
          name: "",
          kind,
          childId: "",
          phone: "",
          email: "",
          address: "",
          notes: "",
          isEmergency: sp.emergencia === "1" || kind === "EMERGENCIA",
        }}
      />
    </>
  );
}
