import Link from "next/link";
import { Card, EmptyState, PageHeader } from "@/components/ui";

export default function LetterNotFound() {
  return (
    <>
      <PageHeader title="Modelo não encontrado" back="/direitos/modelos" backLabel="Modelos" />
      <Card>
        <EmptyState
          emoji="🔎"
          action={
            <Link href="/direitos/modelos" className="btn">
              Ver todos os modelos
            </Link>
          }
        >
          Este modelo não existe ou mudou de endereço. Na lista você encontra todos os modelos de documento.
        </EmptyState>
      </Card>
    </>
  );
}
