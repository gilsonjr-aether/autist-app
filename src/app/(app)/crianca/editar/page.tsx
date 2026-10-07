import Link from "next/link";
import { getChildren, requireActiveChild } from "@/lib/access";
import { Card, Notice, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit } from "@/components/submit-button";
import { ChildForm } from "@/components/crianca/child-form";
import { archiveChild, updateChild } from "@/actions/crianca";
import { callName } from "@/lib/crianca-profile";
import { childFormValues } from "../_lib/profile";

export const metadata = { title: "Editar ficha" };

export default async function EditChildPage() {
  const { ctx, child } = await requireActiveChild();
  const name = callName(child);

  if (!ctx.canEdit) {
    return (
      <>
        <PageHeader title="Editar ficha" back="/crianca" backLabel="Criança" />
        <Notice tone="warn" title="Acesso somente de leitura">
          Você pode ver a ficha de {name}, mas não editar. Se precisar, peça para a pessoa responsável pela família mudar o seu
          acesso.
        </Notice>
      </>
    );
  }

  const siblings = (await getChildren(ctx.family.id)).filter((c) => c.id !== child.id);

  return (
    <>
      <PageHeader title={`Ficha de ${name}`} emoji={child.emoji} back="/crianca" backLabel="Criança" />
      <div className="space-y-8">
        <ChildForm mode="edit" action={updateChild} childId={child.id} values={childFormValues(child)} />

        {ctx.isOwner && (
          <section aria-labelledby="arquivar" className="space-y-2">
            <h2 id="arquivar" className="section-title">
              Arquivar
            </h2>
            <Card>
              <p className="text-[0.9rem] text-muted mb-3">
                Cadastrou por engano ou não acompanha mais {name} por aqui? Arquivar tira {name} das telas do app para todas
                as pessoas da família. Nada é apagado: os registros ficam guardados e dá para restaurar na tela da criança.
                {siblings.length === 0 && " Como é a única criança cadastrada, depois o app vai pedir para cadastrar outra."}
              </p>
              <ActionForm action={archiveChild} className="space-y-2">
                <input type="hidden" name="childId" value={child.id} />
                <ConfirmSubmit
                  className="btn btn-danger w-full"
                  message={`Arquivar ${name}? A ficha e os registros saem das telas do app para toda a família, mas ficam guardados e dá para restaurar depois.`}
                >
                  <Icon name="vault" size={18} /> Arquivar {name}
                </ConfirmSubmit>
              </ActionForm>
            </Card>
          </section>
        )}

        {ctx.isOwner && (
          <section aria-labelledby="excluir-dados" className="space-y-2">
            <h2 id="excluir-dados" className="section-title">
              Excluir dados
            </h2>
            <Card>
              <p className="text-[0.9rem] text-muted mb-3">
                Quer apagar de vez a ficha de {name} e tudo o que foi registrado (diário, saúde, agenda, rotinas e documentos)?
                Isso vale para toda a família e não dá para desfazer.
              </p>
              <Link href={`/crianca/excluir/${child.id}`} className="btn btn-secondary w-full text-neg">
                <Icon name="trash" size={18} /> Excluir os dados de {name}
              </Link>
            </Card>
          </section>
        )}

        <p className="text-center">
          <Link href="/crianca" className="link">
            Cancelar e voltar
          </Link>
        </p>
      </div>
    </>
  );
}
