import { prisma } from "@/lib/db";
import { getChildren, requireFamily } from "@/lib/access";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { ArchivedChildren } from "@/components/crianca/archived-children";
import { ChildForm, EMPTY_CHILD_VALUES } from "@/components/crianca/child-form";
import { createChild } from "@/actions/crianca";

export const metadata = { title: "Cadastrar criança" };

export default async function NewChildPage({ searchParams }: { searchParams: Promise<{ arquivada?: string; excluida?: string }> }) {
  const ctx = await requireFamily();
  const { arquivada, excluida } = await searchParams;
  const children = await getChildren(ctx.family.id);
  const first = children.length === 0;
  const archived = ctx.isOwner
    ? await prisma.child.findMany({
        where: { familyId: ctx.family.id, archivedAt: { not: null } },
        select: { id: true, name: true, nickname: true, emoji: true, color: true, archivedAt: true },
        orderBy: { archivedAt: "desc" },
        take: 50,
      })
    : [];

  if (!ctx.canEdit) {
    return (
      <>
        <PageHeader title="Cadastrar criança" back={first ? undefined : "/crianca"} backLabel="Criança" />
        <Card>
          <EmptyState emoji="🧩">
            {first
              ? "A família ainda não cadastrou nenhuma criança. Assim que a pessoa responsável cadastrar, tudo aparece aqui."
              : "Seu acesso é somente de leitura. Para cadastrar uma criança, peça para a pessoa responsável pela família."}
          </EmptyState>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={first ? "Vamos cadastrar a criança" : "Cadastrar outra criança"}
        back={first ? undefined : "/crianca"}
        backLabel="Criança"
        subtitle={
          first
            ? "Comece pelo nome. O resto você completa quando puder."
            : "Irmãos e irmãs ficam na mesma família. Você troca de criança pelo botão no topo da tela."
        }
      />
      <div className="space-y-8">
        {arquivada && (
          <Notice title="Criança arquivada.">
            Os registros ficaram guardados.{archived.length > 0 && " Se foi engano, é só restaurar logo abaixo."}
          </Notice>
        )}
        {excluida && <Notice tone="pos" title="Dados excluídos.">A ficha e todos os registros daquela criança foram apagados.</Notice>}
        <ChildForm mode="create" action={createChild} values={EMPTY_CHILD_VALUES} />
        {ctx.isOwner && <ArchivedChildren items={archived} />}
      </div>
    </>
  );
}
