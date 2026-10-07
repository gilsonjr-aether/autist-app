import { notFound, redirect } from "next/navigation";
import { requireActiveChild } from "@/lib/access";
import { decryptOpt } from "@/lib/crypto";
import { PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit } from "@/components/submit-button";
import { DocumentForm } from "@/components/saude/document-form";
import { deleteDocument } from "@/actions/saude";
import { toLocalDateInput } from "@/lib/dates";
import { loadDocument } from "../../../_lib/data";

export const metadata = { title: "Editar documento" };

const day = (d: Date | null) => (d ? toLocalDateInput(d) : "");

export default async function EditDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { ctx, child } = await requireActiveChild();
  const { id } = await params;
  if (!ctx.canEdit) redirect("/saude/documentos");
  const doc = await loadDocument(child.id, id);
  if (!doc) notFound();

  return (
    <>
      <PageHeader title="Editar documento" emoji="📄" back="/saude/documentos" backLabel="Documentos" />
      <div className="space-y-8">
        <DocumentForm
          childId={child.id}
          values={{
            id: doc.id,
            kind: doc.kind,
            title: doc.title,
            issuer: doc.issuer ?? "",
            issuedAt: day(doc.issuedAt),
            expiresAt: day(doc.expiresAt),
            location: doc.location ?? "",
            notes: decryptOpt(doc.notes) ?? "",
          }}
        />
        <section aria-labelledby="excluir-doc" className="space-y-2">
          <h2 id="excluir-doc" className="section-title">
            Excluir
          </h2>
          <ActionForm action={deleteDocument} className="space-y-2">
            <input type="hidden" name="childId" value={child.id} />
            <input type="hidden" name="id" value={doc.id} />
            <ConfirmSubmit className="btn btn-danger w-full" message="Excluir este documento da lista? O papel continua com você; só sai do app.">
              <Icon name="trash" size={18} /> Excluir documento
            </ConfirmSubmit>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
