import Link from "next/link";
import { Card, EmptyState, PageHeader } from "@/components/ui";

export default function RightNotFound() {
  return (
    <>
      <PageHeader title="Guia não encontrado" back="/direitos" backLabel="Direitos" />
      <Card>
        <EmptyState
          emoji="🔎"
          action={
            <Link href="/direitos" className="btn">
              Ver todos os direitos
            </Link>
          }
        >
          Este guia não existe ou mudou de endereço. Na lista de direitos você encontra todos os guias atualizados.
        </EmptyState>
      </Card>
    </>
  );
}
