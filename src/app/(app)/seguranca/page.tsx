import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { describeDevice, failureAlertText, protectionLevel, whenLabel } from "@/lib/account";
import { formatDate } from "@/lib/dates";
import { LinkRow, List, Notice, PageHeader, ProgressBar } from "@/components/ui";
import { Icon, RowIcon } from "@/components/icons";
import { StatusIcon, StatusRow } from "@/components/seguranca/status-row";
import { loadFailureAlert, loadLastAccess, loadLastPasswordChange } from "./_lib/data";

export const metadata = { title: "Segurança e privacidade" };

export default async function SecurityPage({ searchParams }: { searchParams: Promise<{ recuperado?: string }> }) {
  const user = await requireUser();
  const { recuperado } = await searchParams;
  const now = new Date();
  const [lastAccess, fails, passwordChangedAt] = await Promise.all([
    loadLastAccess(user.id),
    loadFailureAlert(user, now),
    loadLastPasswordChange(user.id),
  ]);

  const hasRecoveryCode = Boolean(user.recoveryCodeHash);
  const level = protectionLevel({ hasRecoveryCode, totpEnabled: user.totpEnabled });
  const device = lastAccess ? describeDevice(lastAccess.userAgent) : null;
  const toneVar = `var(--${level.tone})`;

  return (
    <>
      <PageHeader
        back="/mais"
        backLabel="Mais"
        title="Segurança e privacidade"
        subtitle="Proteja sua conta e decida o que acontece com os seus dados."
      />

      <div className="space-y-7">
        {recuperado && (
          <Notice tone="warn" title="Senha redefinida com o código.">
            Ele não vale mais: gere um novo e reative a verificação em duas etapas.
            <span className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
              <Link href="/seguranca/recuperacao" className="link">
                Gerar um novo código
              </Link>
              <Link href="/seguranca/duas-etapas" className="link">
                Reativar a verificação
              </Link>
            </span>
          </Notice>
        )}

        {fails && (
          <Notice tone="warn" title="Tentativas de entrada que deram errado">
            Houve {failureAlertText(fails.count)} A mais recente foi {whenLabel(fails.last, now).toLowerCase()}. Se foi você
            errando a senha, tudo bem. Se não foi, troque a senha agora e ative a verificação em duas etapas.
            <span className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
              <Link href="/seguranca/acessos" className="link">
                Ver histórico de acessos
              </Link>
              <Link href="/seguranca/senha" className="link">
                Trocar a senha
              </Link>
            </span>
          </Notice>
        )}

        <section aria-labelledby="nivel" className="space-y-2">
          <h2 id="nivel" className="section-title">
            Nível de proteção
          </h2>
          <div className="card p-4 space-y-3">
            <div className="flex items-center gap-3">
              <span
                className="shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center"
                style={{ background: `color-mix(in srgb, ${toneVar} 15%, transparent)`, color: toneVar }}
                aria-hidden="true"
              >
                <Icon name="shield" size={26} stroke={1.9} />
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-[0.8rem] text-muted">Proteção da sua conta</div>
                <div className="display text-2xl" style={{ color: toneVar }}>
                  {level.label}
                </div>
              </div>
              <span className="num text-[0.9rem] text-muted">
                {level.score} de {level.total}
              </span>
            </div>
            <ProgressBar pct={(level.score / level.total) * 100} color={toneVar} />
            <p className="text-[0.92rem]">{level.message}</p>
            {level.next && (
              <Link href={level.next.href} className="btn btn-tinted w-full">
                {level.next.label}
              </Link>
            )}
          </div>
        </section>

        <List title="O que protege a sua conta">
          <StatusRow
            href="/seguranca/senha"
            status="ok"
            title="Senha forte"
            subtitle={
              passwordChangedAt
                ? `Com letras e números. Trocada em ${formatDate(passwordChangedAt)}.`
                : "Com letras e números. Toque para trocar."
            }
          />
          <StatusRow
            href="/seguranca/recuperacao"
            status={hasRecoveryCode ? "ok" : "todo"}
            title="Código de recuperação"
            subtitle={
              hasRecoveryCode
                ? "Gerado. Guarde em um lugar seguro."
                : "Ainda não gerado. Sem ele, esquecer a senha pode deixar você sem acesso."
            }
          />
          <StatusRow
            href="/seguranca/duas-etapas"
            status={user.totpEnabled ? "ok" : "todo"}
            title="Verificação em duas etapas"
            subtitle={
              user.totpEnabled
                ? "Ativa: ao entrar, o app pede um código do seu celular."
                : "Desligada. Ative para pedir um código do celular ao entrar."
            }
          />
          <StatusRow
            href="/seguranca/acessos"
            status={fails ? "alert" : "info"}
            icon={fails ? "alert" : "clock"}
            title="Último acesso"
            subtitle={
              lastAccess && device
                ? `${whenLabel(lastAccess.createdAt, now)} · ${device.label}`
                : "Ainda sem registro de acesso."
            }
          />
        </List>

        <List title="Sua conta e seus dados">
          <LinkRow
            href="/seguranca/conta"
            icon={<RowIcon name="user" color="#2e7d9b" />}
            title="Nome, e-mail e tema"
            subtitle={user.email}
          />
          <LinkRow
            href="/seguranca/privacidade"
            icon={<RowIcon name="eye" color="#7a5ab8" />}
            title="Privacidade e resumo com IA"
            subtitle={user.aiConsent ? "Resumo com IA ativado" : "Resumo com IA desligado"}
          />
          <LinkRow
            href="/seguranca/privacidade#meus-dados"
            icon={<RowIcon name="download" color="#2f9e7a" />}
            title="Baixar meus dados"
            subtitle="Uma cópia de tudo, em um arquivo"
          />
          <LinkRow
            href="/seguranca/acessos"
            icon={<RowIcon name="phone" color="#4a6fa5" />}
            title="Aparelhos e acessos"
            subtitle="Histórico e “sair de todos os aparelhos”"
          />
        </List>

        <List title="Zona de perigo">
          <Link href="/seguranca/excluir-conta" className="row">
            <StatusIcon status="alert" icon="trash" />
            <span className="flex-1 min-w-0">
              <span className="block font-medium text-neg">Excluir minha conta</span>
              <span className="block text-[0.82rem] text-muted">Apaga a conta e os dados de que você é a única responsável</span>
            </span>
            <Icon name="chevronRight" size={16} stroke={2.2} className="chev" />
          </Link>
        </List>

        <p className="text-[0.85rem] text-muted text-center">
          Leia a{" "}
          <Link href="/privacidade" className="link">
            Política de privacidade
          </Link>{" "}
          e os{" "}
          <Link href="/termos" className="link">
            Termos de uso
          </Link>
          .
        </p>
      </div>
    </>
  );
}
