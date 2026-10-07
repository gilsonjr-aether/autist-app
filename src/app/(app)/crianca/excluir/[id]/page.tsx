import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireFamily } from "@/lib/access";
import { Card, Field, List, Notice, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit } from "@/components/submit-button";
import { deleteChild } from "@/actions/crianca";
import { callName } from "@/lib/crianca-profile";

export const metadata = { title: "Excluir dados da criança" };

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * Exclusão definitiva dos dados de uma criança (ativa ou arquivada).
 * Só a responsável principal; a criança é buscada junto com a família.
 */
export default async function DeleteChildPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireFamily();
  const { id } = await params;

  if (!ctx.isOwner) {
    return (
      <>
        <PageHeader title="Excluir dados da criança" back="/crianca" backLabel="Criança" />
        <Notice tone="warn" title="Só a responsável principal pode excluir">
          Excluir os dados de uma criança apaga tudo para toda a família. Se for preciso, peça para a pessoa responsável principal.
        </Notice>
      </>
    );
  }

  const child = ID_RE.test(id)
    ? await prisma.child.findFirst({
        where: { id, familyId: ctx.family.id },
        select: {
          id: true,
          name: true,
          nickname: true,
          emoji: true,
          archivedAt: true,
          _count: {
            select: {
              logs: true,
              milestones: true,
              medications: true,
              documents: true,
              events: true,
              routines: true,
              questions: true,
              shareLinks: true,
            },
          },
        },
      })
    : null;
  if (!child) notFound();

  const name = callName(child);
  const c = child._count;
  const items = [
    count(c.logs, "registro no diário", "registros no diário"),
    count(c.milestones, "conquista", "conquistas"),
    count(c.medications, "remédio (com as doses marcadas)", "remédios (com as doses marcadas)"),
    count(c.documents, "documento", "documentos"),
    count(c.events, "compromisso da agenda", "compromissos da agenda"),
    count(c.routines, "rotina", "rotinas"),
    count(c.questions, "pergunta para a consulta", "perguntas para a consulta"),
    count(c.shareLinks, "link de relatório", "links de relatório"),
  ];
  const back = child.archivedAt ? "/crianca" : "/crianca/editar";

  return (
    <>
      <PageHeader title="Excluir dados da criança" emoji={child.emoji} back={back} backLabel={child.archivedAt ? "Criança" : "Ficha"} />

      <div className="space-y-7">
        <Notice tone="danger" title="Isso não pode ser desfeito.">
          A ficha de {name} e tudo o que foi registrado sobre {name} são apagados para sempre, para todas as pessoas da família.
        </Notice>

        <List title="O que será apagado" footer="Também saem a ficha (com alergias e plano de saúde), os alimentos, os direitos acompanhados e os contatos da equipe ligados só a esta criança.">
          {items.map((text) => (
            <div key={text} className="row text-[0.95rem]">
              <span aria-hidden="true">🗑️</span>
              <span>{text}</span>
            </div>
          ))}
        </List>

        <Card title="Antes de excluir">
          <ul className="space-y-3 text-[0.92rem]">
            <li className="flex gap-3">
              <span aria-hidden="true">💾</span>
              <span>
                Se quiser guardar uma cópia,{" "}
                <a href="/api/exportar" download className="link">
                  baixe os dados
                </a>{" "}
                primeiro.
              </span>
            </li>
            {!child.archivedAt && (
              <li className="flex gap-3">
                <span aria-hidden="true">📦</span>
                <span>
                  Só quer tirar {name} das telas? Use “Arquivar” na{" "}
                  <Link href="/crianca/editar" className="link">
                    ficha
                  </Link>
                  : nada é apagado e dá para restaurar depois.
                </span>
              </li>
            )}
          </ul>
        </Card>

        <Card title="Confirmar exclusão">
          <ActionForm action={deleteChild} className="space-y-4">
            <input type="hidden" name="childId" value={child.id} />
            <Field
              label={`Para confirmar, digite o nome: ${child.name}`}
              htmlFor="confirmName"
              hint="Maiúsculas, minúsculas e acentos não fazem diferença."
            >
              <input
                id="confirmName"
                name="confirmName"
                className="input"
                required
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={200}
              />
            </Field>
            <ConfirmSubmit
              className="btn btn-danger btn-lg w-full"
              message={`Excluir para sempre os dados de ${name}? Não dá para desfazer.`}
            >
              <Icon name="trash" size={18} /> Excluir os dados de {name} para sempre
            </ConfirmSubmit>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
