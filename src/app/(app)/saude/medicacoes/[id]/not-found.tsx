import Link from "next/link";
import { Card, EmptyState, PageHeader } from "@/components/ui";

export default function MedicationNotFound() {
  return (
    <>
      <PageHeader title="Remédio não encontrado" back="/saude/medicacoes" backLabel="Medicações" />
      <Card>
        <EmptyState
          emoji="🔎"
          action={
            <Link href="/saude/medicacoes" className="btn">
              Ver as medicações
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
