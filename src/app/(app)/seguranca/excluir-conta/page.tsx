import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { ROLES, labelOf } from "@/lib/constants";
import { DELETE_CONFIRMATION_WORD, planAccountDeletion } from "@/lib/account";
import { Card, Field, List, Notice, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit } from "@/components/submit-button";
import { PasswordField } from "@/components/seguranca/password-field";
import { deleteAccount } from "@/actions/seguranca";
import { loadMembershipsForDeletion } from "../_lib/data";

export const metadata = { title: "Excluir minha conta" };

function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

export default async function DeleteAccountPage() {
  const user = await requireUser();
  const memberships = await loadMembershipsForDeletion(user.id);
  const plan = planAccountDeletion(
    user.id,
    memberships.map((m) => ({ familyId: m.familyId, familyName: m.family.name, role: m.role, members: m.family.members }))
  );
  const childrenOf = new Map(memberships.map((m) => [m.familyId, m.family.children.map((c) => c.name)]));
  const toDelete = plan.familiesToDelete;
  const toLeave = plan.familiesToLeave;
  const confirmMessage =
    toDelete.length > 0
      ? `Excluir a sua conta e apagar ${toDelete.length === 1 ? "1 família inteira" : `${toDelete.length} famílias inteiras`} para sempre? Não dá para desfazer.`
      : "Excluir a sua conta para sempre? Não dá para desfazer.";

  return (
    <>
      <PageHeader back="/seguranca" backLabel="Segurança" title="Excluir minha conta" />

      <div className="space-y-7">
        <Notice tone="danger" title="Isso não pode ser desfeito.">
          A sua conta e os seus dados pessoais (como os check-ins do Cuidar de mim) são apagados, e você sai de todos os
          aparelhos.
        </Notice>

        <Card title="Antes de excluir">
          <ul className="space-y-3 text-[0.92rem]">
            <li className="flex gap-3">
              <span aria-hidden="true">💾</span>
              <span>
                Se quiser guardar uma cópia,{" "}
                <a href="/api/exportar" download className="link">
                  baixe os seus dados
                </a>{" "}
                primeiro.
              </span>
            </li>
            {toDelete.length > 0 && (
              <li className="flex gap-3">
                <span aria-hidden="true">🤝</span>
                <span>
                  Outra pessoa vai continuar cuidando? Em{" "}
                  <Link href="/familia" className="link">
                    Família
                  </Link>
                  , torne essa pessoa responsável principal. Assim a família e os registros continuam com ela.
                </span>
              </li>
            )}
          </ul>
        </Card>

        {toDelete.length > 0 && (
          <List
            title={plural(toDelete.length, "Esta família será apagada inteira", "Estas famílias serão apagadas inteiras")}
            footer="Você é a única pessoa responsável principal. Tudo o que foi registrado (crianças, diário, agenda, saúde, rotinas e documentos) será apagado, também para as outras pessoas."
          >
            {toDelete.map((f) => {
              const kids = childrenOf.get(f.id) ?? [];
              return (
                <div key={f.id} className="row !items-start">
                  <span className="avatar" aria-hidden="true">
                    🏡
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-neg">{f.name}</div>
                    <div className="text-[0.82rem] text-muted">
                      {kids.length > 0 ? `${plural(kids.length, "Criança", "Crianças")}: ${kids.join(", ")}` : "Sem crianças cadastradas"}
                    </div>
                    {f.otherMembers > 0 && (
                      <div className="text-[0.82rem] text-warn font-medium">
                        {f.otherMembers} {plural(f.otherMembers, "outra pessoa vai", "outras pessoas vão")} perder o acesso.
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </List>
        )}

        {toLeave.length > 0 && (
          <List
            title={plural(toLeave.length, "Nesta família, você só sai", "Nestas famílias, você só sai")}
            footer="Os registros continuam para as outras pessoas da família."
          >
            {toLeave.map((f) => (
              <div key={f.id} className="row">
                <span className="avatar" aria-hidden="true">
                  👋
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-medium">{f.name}</div>
                  <div className="text-[0.82rem] text-muted">Seu papel: {labelOf(ROLES, f.role, "Participante")}</div>
                </div>
              </div>
            ))}
          </List>
        )}

        <Card title="Confirmar exclusão">
          <ActionForm action={deleteAccount} className="space-y-4">
            <input type="hidden" name="familiesToDelete" value={toDelete.map((f) => f.id).join(",")} />
            <PasswordField name="password" label="Sua senha atual" autoComplete="current-password" />
            <Field
              label={`Para confirmar, digite ${DELETE_CONFIRMATION_WORD}`}
              htmlFor="confirmation"
              hint="Em letras maiúsculas ou minúsculas, tanto faz."
            >
              <input
                id="confirmation"
                name="confirmation"
                className="input uppercase tracking-wider"
                required
                autoComplete="off"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                maxLength={20}
              />
            </Field>
            <ConfirmSubmit className="btn btn-danger btn-lg w-full" message={confirmMessage}>
              <Icon name="trash" size={18} /> Excluir minha conta para sempre
            </ConfirmSubmit>
          </ActionForm>
        </Card>

        <p className="text-[0.82rem] text-muted">
          Os registros de acesso (data, hora e IP) podem ser guardados por até 6 meses, como exige o Marco Civil da Internet. Saiba
          mais na{" "}
          <Link href="/privacidade" className="link">
            Política de privacidade
          </Link>
          .
        </p>
      </div>
    </>
  );
}
