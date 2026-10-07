import Link from "next/link";
import { Card, EmptyState, PageHeader } from "@/components/ui";

export default function EventNotFound() {
  return (
    <>
      <PageHeader title="Compromisso não encontrado" back="/agenda" backLabel="Agenda" />
      <Card>
        <EmptyState
          emoji="🔎"
          action={
            <Link href="/agenda" className="btn">
              Voltar para a agenda
            </Link>
          }
        >
          Ele pode ter sido excluído por alguém da família, ou o link está incompleto.
        </EmptyState>
      </Card>
    </>
  );
}
