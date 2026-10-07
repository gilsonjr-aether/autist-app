import Link from "next/link";
import QRCode from "qrcode";
import { requireUser } from "@/lib/auth";
import { decrypt } from "@/lib/crypto";
import { otpauthUrl } from "@/lib/totp";
import { groupSecret } from "@/lib/account";
import { Card, Notice, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { PasswordField } from "@/components/seguranca/password-field";
import { CodeField } from "@/components/seguranca/code-field";
import { CopyTextButton } from "@/components/seguranca/copy-text-button";
import { OnOffChip } from "@/components/seguranca/status-row";
import { cancelTotpSetup, confirmTotp, disableTotp, startTotpSetup } from "@/actions/seguranca";

export const metadata = { title: "Verificação em duas etapas" };

type SearchParams = Promise<{ ativada?: string; desativada?: string; erro?: string }>;

type Setup = { url: string; qr: string | null; key: string };

/** Monta o QR code do segredo ainda não confirmado (só a própria pessoa vê). */
async function loadSetup(encrypted: string, email: string): Promise<Setup | null> {
  const secret = decrypt(encrypted);
  if (!/^[A-Z2-7]{16,}$/.test(secret)) return null; // segredo ilegível (chave trocada): recomeçar
  const url = otpauthUrl(secret, email);
  let qr: string | null = null;
  try {
    qr = await QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 1, width: 240 });
  } catch {
    qr = null;
  }
  return { url, qr, key: groupSecret(secret) };
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="card p-4">
      <div className="flex items-start gap-3">
        <span
          className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center font-bold num"
          style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
          aria-hidden="true"
        >
          {n}
        </span>
        <div className="flex-1 min-w-0 space-y-3">
          <h2 className="font-semibold text-[1.02rem] leading-tight pt-1">
            <span className="sr-only">Passo {n}: </span>
            {title}
          </h2>
          {children}
        </div>
      </div>
    </li>
  );
}

export default async function TwoFactorPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const hasRecoveryCode = Boolean(user.recoveryCodeHash);
  const mode = user.totpEnabled ? "on" : user.totpSecret ? "setup" : "off";
  const setup = mode === "setup" && user.totpSecret ? await loadSetup(user.totpSecret, user.email) : null;

  return (
    <>
      <PageHeader
        back="/seguranca"
        backLabel="Segurança"
        title="Verificação em duas etapas"
        subtitle="Uma segunda trava: além da senha, o app pede um código que aparece no seu celular."
      />

      <div className="space-y-7">
        {sp.ativada && mode === "on" && (
          <Notice tone="pos" title="Pronto! A verificação em duas etapas está ativa. 🔒">
            Da próxima vez que entrar, tenha o celular com o aplicativo por perto.
            {!hasRecoveryCode && (
              <>
                {" "}
                Gere também o{" "}
                <Link href="/seguranca/recuperacao" className="link">
                  código de recuperação
                </Link>
                : é ele que salva se você perder o celular.
              </>
            )}
          </Notice>
        )}
        {sp.desativada && mode === "off" && (
          <Notice title="A verificação em duas etapas foi desligada.">
            Agora o app pede só a senha para entrar. Você pode ativar de novo quando quiser.
          </Notice>
        )}
        {sp.erro && (
          <Notice tone="danger" title="Não foi possível agora.">
            Tente de novo em instantes.
          </Notice>
        )}

        {mode === "off" && (
          <>
            <Card title="Como funciona">
              <ul className="space-y-3 text-[0.95rem]">
                <li className="flex gap-3">
                  <span aria-hidden="true">📲</span>
                  <span>
                    Você instala um aplicativo autenticador gratuito no celular, como o <strong>Google Authenticator</strong> ou o{" "}
                    <strong>Microsoft Authenticator</strong>.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span aria-hidden="true">🔢</span>
                  <span>
                    Ao entrar no Caminho Azul, depois da senha, você digita o código de 6 números que aparece nele. O código
                    muda a cada 30 segundos.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span aria-hidden="true">🛡️</span>
                  <span>Assim, mesmo que alguém descubra a sua senha, não consegue entrar sem o seu celular.</span>
                </li>
              </ul>
            </Card>

            {!hasRecoveryCode && (
              <Notice tone="warn" title="Antes, gere o código de recuperação">
                Se você perder ou trocar de celular, é com ele que você volta a entrar.{" "}
                <Link href="/seguranca/recuperacao" className="link">
                  Gerar agora
                </Link>
              </Notice>
            )}

            <form action={startTotpSetup}>
              <SubmitButton className="btn btn-lg w-full" pendingLabel="Preparando…">
                <Icon name="lock" size={20} /> Começar a ativar
              </SubmitButton>
            </form>
          </>
        )}

        {mode === "setup" && !setup && (
          <Notice tone="danger" title="Não foi possível mostrar o QR code.">
            <span className="block mb-3">Vamos gerar um novo. Se você já tinha adicionado o Caminho Azul no aplicativo, apague essa conta de lá.</span>
            <form action={startTotpSetup}>
              <SubmitButton className="btn w-full" pendingLabel="Gerando…">
                Gerar um novo QR code
              </SubmitButton>
            </form>
          </Notice>
        )}

        {mode === "setup" && setup && (
          <>
            <ol className="space-y-3">
              <Step n={1} title="Instale um aplicativo autenticador">
                <p className="text-[0.92rem] text-muted">
                  O <strong>Google Authenticator</strong> ou o <strong>Microsoft Authenticator</strong> são gratuitos, na Play
                  Store ou na App Store. Se você já usa um, pode usar o mesmo.
                </p>
              </Step>

              <Step n={2} title="Adicione o Caminho Azul no aplicativo">
                <p className="text-[0.92rem] text-muted">
                  No aplicativo, toque em <strong>+</strong> e escolha <strong>ler QR code</strong>. Aponte a câmera para o
                  código:
                </p>
                {setup.qr ? (
                  <div className="flex justify-center">
                    {/* QR em data URL gerado no servidor (a CSP permite img data:) */}
                    <img
                      src={setup.qr}
                      alt="QR code para adicionar o Caminho Azul no aplicativo autenticador"
                      width={240}
                      height={240}
                      className="rounded-xl bg-white p-2"
                    />
                  </div>
                ) : (
                  <p className="text-[0.9rem] text-warn">O QR code não carregou. Use a chave abaixo.</p>
                )}
                <a href={setup.url} className="btn btn-secondary w-full">
                  <Icon name="link" size={18} /> Abrir no aplicativo deste celular
                </a>
                <div className="space-y-2">
                  <p className="text-[0.85rem] text-muted">
                    Não dá para escanear? No aplicativo, escolha <strong>inserir chave de configuração</strong>, use o nome
                    “Caminho Azul”, escolha <strong>baseada em tempo</strong> e digite esta chave:
                  </p>
                  <div className="rounded-xl p-3 text-center" style={{ background: "var(--fill)" }}>
                    <code className="num font-mono text-[1.05rem] font-semibold tracking-wider select-all break-words">
                      {setup.key}
                    </code>
                  </div>
                  <div className="flex justify-center">
                    <CopyTextButton text={setup.key.replace(/\s/g, "")} label="Copiar chave" />
                  </div>
                </div>
              </Step>

              <Step n={3} title="Confirme com o código do aplicativo">
                <ActionForm action={confirmTotp} className="space-y-4">
                  <CodeField id="code-confirm" />
                  <PasswordField name="password" label="Sua senha atual" autoComplete="current-password" hint="Para ter certeza de que é você." />
                  <SubmitButton className="btn btn-lg w-full" pendingLabel="Conferindo…">
                    Ativar verificação
                  </SubmitButton>
                </ActionForm>
              </Step>
            </ol>

            <form action={cancelTotpSetup} className="text-center">
              <SubmitButton className="btn btn-ghost" pendingLabel="Cancelando…">
                Cancelar e deixar desligada
              </SubmitButton>
            </form>
          </>
        )}

        {mode === "on" && (
          <>
            <Card>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-semibold">Verificação em duas etapas</span>
                <OnOffChip on />
              </div>
              <p className="text-[0.92rem] text-muted">
                Ao entrar, depois da senha, o app pede o código de 6 números do seu aplicativo autenticador.
              </p>
            </Card>

            <Card title="Trocou ou perdeu o celular?">
              <ul className="space-y-3 text-[0.92rem]">
                <li>
                  <strong>Vai trocar de celular:</strong> antes de apagar o aplicativo do celular antigo, desative aqui e ative de
                  novo com o celular novo.
                </li>
                <li>
                  <strong>Perdeu o celular:</strong> na tela de entrada, use{" "}
                  <Link href="/recuperar" className="link">
                    o código de recuperação
                  </Link>
                  . Você cria uma nova senha e a verificação em duas etapas é desligada.
                </li>
              </ul>
            </Card>

            <Card title="Desativar">
              <p className="text-[0.9rem] text-muted mb-4">
                Sem a verificação, quem souber a sua senha consegue entrar. Para desativar, confirme a senha e o código atual.
              </p>
              <ActionForm action={disableTotp} className="space-y-4">
                <PasswordField name="password" label="Sua senha atual" autoComplete="current-password" />
                <CodeField id="code-disable" />
                <SubmitButton className="btn btn-danger w-full" pendingLabel="Desativando…">
                  Desativar verificação em duas etapas
                </SubmitButton>
              </ActionForm>
            </Card>
          </>
        )}
      </div>
    </>
  );
}
