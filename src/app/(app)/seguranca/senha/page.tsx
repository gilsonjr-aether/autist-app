import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { Card, Notice, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { PasswordField } from "@/components/seguranca/password-field";
import { changePassword } from "@/actions/seguranca";
import { loadLastPasswordChange } from "../_lib/data";

export const metadata = { title: "Trocar senha" };

export default async function ChangePasswordPage() {
  const user = await requireUser();
  const changedAt = await loadLastPasswordChange(user.id);

  return (
    <>
      <PageHeader
        back="/seguranca"
        backLabel="Segurança"
        title="Trocar senha"
        subtitle={changedAt ? `A última troca foi em ${formatDate(changedAt)}.` : "Troque se achar que alguém pode saber a sua senha."}
      />

      <div className="space-y-7">
        <Notice>
          Ao trocar a senha, <strong>todos os outros aparelhos saem da conta</strong>. Este aparelho continua conectado.
        </Notice>

        <Card>
          <ActionForm action={changePassword} resetOnSuccess className="space-y-4">
            <PasswordField name="currentPassword" label="Senha atual" autoComplete="current-password" />
            <PasswordField
              name="newPassword"
              label="Nova senha"
              autoComplete="new-password"
              minLength={8}
              hint="Pelo menos 8 caracteres, com letras e números."
            />
            <PasswordField name="confirmPassword" label="Repita a nova senha" autoComplete="new-password" minLength={8} />
            <SubmitButton className="btn btn-lg w-full" pendingLabel="Trocando…">
              Trocar senha
            </SubmitButton>
          </ActionForm>
        </Card>

        <Card title="Dicas para uma senha forte">
          <ul className="space-y-2 text-[0.92rem] list-disc pl-5">
            <li>Uma frase curta que só você conhece, com um número no meio, é forte e fácil de lembrar.</li>
            <li>Evite datas de nascimento, nomes da família e sequências como 123456.</li>
            <li>Não repita a senha do e-mail, do banco ou das redes sociais.</li>
            <li>O gerenciador de senhas do celular (do Google ou do iPhone) pode guardar para você.</li>
          </ul>
        </Card>

        <p className="text-[0.85rem] text-muted">
          Esqueceu a senha atual? Crie uma nova com o seu código de recuperação, na tela{" "}
          <Link href="/recuperar" className="link">
            Recuperar acesso
          </Link>
          .
        </p>
      </div>
    </>
  );
}
