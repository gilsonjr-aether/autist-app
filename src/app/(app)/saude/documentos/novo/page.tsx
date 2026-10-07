import { requireActiveChild } from "@/lib/access";
import { Notice, PageHeader } from "@/components/ui";
import { DocumentForm } from "@/components/saude/document-form";
import { DOC_KINDS } from "@/lib/constants";
import { callName } from "@/lib/crianca-profile";

export const metadata = { title: "Novo documento" };

export default async function NewDocumentPage({ searchParams }: { searchParams: Promise<{ tipo?: string | string[] }> }) {
  const { ctx, child } = await requireActiveChild();
  const { tipo } = await searchParams;
  const name = callName(child);
  const kind = typeof tipo === "string" && DOC_KINDS.some((k) => k.value === tipo) ? tipo : "LAUDO";

  if (!ctx.canEdit) {
    return (
      <>
        <PageHeader title="Novo documento" back="/saude/documentos" backLabel="Documentos" />
        <Notice tone="warn" title="Acesso somente de leitura">
          Você pode ver os documentos de {name}, mas não cadastrar. Se precisar, peça para a pessoa responsável pela família
          mudar o seu acesso.
        </Notice>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Novo documento" emoji="📄" back="/saude/documentos" backLabel="Documentos" subtitle={`De ${name}.`} />
      <DocumentForm
        childId={child.id}
        values={{ kind, title: "", issuer: "", issuedAt: "", expiresAt: "", location: "", notes: "" }}
      />
    </>
  );
}
