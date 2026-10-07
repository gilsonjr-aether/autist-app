import { requireUser } from "@/lib/auth";
import { Card, Notice, PageHeader } from "@/components/ui";
import { RecoveryCodeGenerator } from "@/components/recovery-code";
import { OnOffChip } from "@/components/seguranca/status-row";

export const metadata = { title: "Código de recuperação" };

export default async function RecoveryCodePage() {
  const user = await requireUser();
  const hasCode = Boolean(user.recoveryCodeHash);

  return (
    <>
      <PageHeader
        back="/seguranca"
        backLabel="Segurança"
        title="Código de recuperação"
        subtitle="A chave reserva da sua conta, para quando você esquecer a senha ou perder o celular."
      />

      <div className="space-y-7">
        <Card>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="font-semibold">Seu código</span>
            <OnOffChip on={hasCode} onLabel="Gerado" offLabel="Ainda não gerado" />
          </div>
          <RecoveryCodeGenerator hasCode={hasCode} needsTotp={user.totpEnabled} />
        </Card>

        <Card title="Como funciona">
          <ul className="space-y-3 text-[0.92rem]">
            <li className="flex gap-3">
              <span aria-hidden="true">🔑</span>
              <span>
                É um código como <span className="num font-semibold">ABCD-EFGH-JKLM</span>. Se você esquecer a senha, entra na
                tela <strong>Recuperar acesso</strong>, digita o e-mail, o código e cria uma senha nova.
              </span>
            </li>
            <li className="flex gap-3">
              <span aria-hidden="true">👀</span>
              <span>Ele aparece uma única vez. Nem a equipe do Caminho Azul consegue ver o seu código depois.</span>
            </li>
            <li className="flex gap-3">
              <span aria-hidden="true">♻️</span>
              <span>
                Cada código vale uma vez. Depois de usar, ou se gerar um novo, o anterior deixa de valer. Usar o código também
                desliga a verificação em duas etapas, porque normalmente quem usa perdeu o celular.
              </span>
            </li>
          </ul>
        </Card>

        <Notice title="Onde guardar">
          Anote em um papel e guarde junto com os documentos importantes, ou salve no gerenciador de senhas do celular. Não
          guarde só neste celular: se ele sumir, o código vai junto. Não mande por WhatsApp nem por e-mail.
        </Notice>
      </div>
    </>
  );
}
