import Link from "next/link";
import { Card, EmptyState, PageHeader } from "@/components/ui";

export default function ContactNotFound() {
  return (
    <>
      <PageHeader title="Contato não encontrado" back="/saude/equipe" backLabel="Equipe" />
      <Card>
        <EmptyState
          emoji="🔎"
          action={
            <Link href="/saude/equipe" className="btn">
              Ver a equipe
            </Link>
          }
        >
          Ele pode ter sido excluído por alguém da família, ou o link está incompleto.
        </EmptyState>
      </Card>
    </>
  );
}
