import Link from "next/link";
import { Card, EmptyState, PageHeader } from "@/components/ui";

export default function ArticleNotFound() {
  return (
    <>
      <PageHeader title="Texto não encontrado" back="/aprender" backLabel="Aprender" />
      <Card>
        <EmptyState
          emoji="🔎"
          action={
            <Link href="/aprender" className="btn">
              Ver todos os textos
            </Link>
          }
        >
          Este texto não existe ou mudou de endereço. Em Aprender você encontra todos os textos.
        </EmptyState>
      </Card>
    </>
  );
}
