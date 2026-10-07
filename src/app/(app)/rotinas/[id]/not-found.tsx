import Link from "next/link";
import { Card, EmptyState, PageHeader } from "@/components/ui";

export default function RoutineNotFound() {
  return (
    <>
      <PageHeader title="Rotina não encontrada" back="/rotinas" backLabel="Rotinas" />
      <Card>
        <EmptyState
          emoji="🔎"
          action={
            <Link href="/rotinas" className="btn">
              Voltar para as rotinas
            </Link>
          }
        >
          Ela pode ter sido excluída por alguém da família, ou o link está incompleto.
        </EmptyState>
      </Card>
    </>
  );
}
