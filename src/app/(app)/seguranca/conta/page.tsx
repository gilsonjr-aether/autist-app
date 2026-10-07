import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { Card, Field, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { PasswordField } from "@/components/seguranca/password-field";
import { ThemeForm } from "@/components/seguranca/theme-form";
import { setTheme, updateEmail, updateName } from "@/actions/seguranca";

export const metadata = { title: "Minha conta" };

export default async function AccountPage() {
  const user = await requireUser();

  return (
    <>
      <PageHeader
        back="/seguranca"
        backLabel="Segurança"
        title="Minha conta"
        subtitle={`Conta criada em ${formatDate(user.createdAt)}.`}
      />

      <div className="space-y-7">
        <Card title="Seu nome" footer="É assim que as outras pessoas da família veem você no app.">
          <ActionForm action={updateName} className="space-y-4">
            <Field label="Nome" htmlFor="name">
              <input
                id="name"
                name="name"
                className="input"
                defaultValue={user.name}
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
              />
            </Field>
            <SubmitButton className="btn w-full">Salvar nome</SubmitButton>
          </ActionForm>
        </Card>

        <Card
          title="E-mail de acesso"
          footer="O app não envia e-mails de confirmação. Confira com cuidado: é este e-mail que você vai digitar para entrar."
        >
          <p className="text-[0.9rem] mb-4">
            E-mail atual: <strong className="break-all">{user.email}</strong>
          </p>
          <ActionForm action={updateEmail} resetOnSuccess className="space-y-4">
            <Field label="Novo e-mail" htmlFor="email">
              <input
                id="email"
                name="email"
                type="email"
                className="input"
                required
                maxLength={160}
                autoComplete="email"
                inputMode="email"
                autoCapitalize="none"
                spellCheck={false}
              />
            </Field>
            <PasswordField name="password" label="Sua senha atual" autoComplete="current-password" hint="Para ter certeza de que é você." />
            <SubmitButton className="btn w-full" pendingLabel="Alterando…">
              Alterar e-mail
            </SubmitButton>
          </ActionForm>
        </Card>

        <Card title="Aparência" footer="O tema escuro cansa menos a vista à noite. No automático, o app segue o celular.">
          <ThemeForm action={setTheme} current={user.theme} />
        </Card>

        <Card title="Termos e consentimento">
          <p className="text-[0.9rem] text-muted">
            Você aceitou os Termos de uso e a Política de privacidade em {formatDate(user.consentAt)}.
          </p>
        </Card>
      </div>
    </>
  );
}
