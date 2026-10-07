import Link from "next/link";
import { Card, EmptyState, PageHeader } from "@/components/ui";

export default function DocumentNotFound() {
  return (
    <>
      <PageHeader title="Documento não encontrado" back="/saude/documentos" backLabel="Documentos" />
      <Card>
        <EmptyState
          emoji="🔎"
          action={
            <Link href="/saude/documentos" className="btn">
              Ver os documentos
            </Link>
          }
        >
          Ele pode ter sido excluído por alguém da família, ser de outra criança (troque no topo da tela) ou o link está
          incompleto.
        </EmptyState>
      </Card>
    </>
  );
}
