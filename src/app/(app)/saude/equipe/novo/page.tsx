import { getChildren, requireFamily } from "@/lib/access";
import { Notice, PageHeader } from "@/components/ui";
import { ContactForm } from "@/components/saude/contact-form";
import { CONTACT_RETURNS, safeContactReturn } from "@/components/saude/contact-return";
import { CONTACT_KINDS } from "@/lib/constants";

export const metadata = { title: "Novo contato" };

type SearchParams = Promise<{ tipo?: string | string[]; emergencia?: string | string[]; voltar?: string | string[] }>;

export default async function NewContactPage({ searchParams }: { searchParams: SearchParams }) {
  const ctx = await requireFamily();
  const sp = await searchParams;
  // Veio do cartão ou do Cuidar de mim: o voltar e o salvar levam de volta para lá.
  const returnTo = safeContactReturn(sp.voltar);
  const back = returnTo ?? "/saude/equipe";
  const backLabel = returnTo ? CONTACT_RETURNS[returnTo] : "Equipe";

  if (!ctx.canEdit) {
    return (
      <>
        <PageHeader title="Novo contato" back={back} backLabel={backLabel} />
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
      <PageHeader title="Novo contato" emoji="👥" back={back} backLabel={backLabel} />
      <ContactForm
        returnTo={returnTo}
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
