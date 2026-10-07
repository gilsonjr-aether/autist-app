import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { describeDevice, failureAlertText, loginReasonLabel, maskIp, securityChangeLabel, whenLabel } from "@/lib/account";
import { Card, EmptyState, List, Notice, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ConfirmSubmit, SubmitButton } from "@/components/submit-button";
import { StatusIcon } from "@/components/seguranca/status-row";
import { signOutEverywhere } from "@/actions/seguranca";
import { logoutAction } from "@/actions/auth";
import { accessWhere, loadFailureAlert } from "../_lib/data";

export const metadata = { title: "Aparelhos e acessos" };

const HISTORY_SHOWN = 20;
const CHANGES_SHOWN = 10;

type SearchParams = Promise<{ saiu?: string; erro?: string }>;

export default async function AccessPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const now = new Date();

  const [events, changes, fails] = await Promise.all([
    prisma.loginEvent.findMany({
      where: accessWhere(user),
      orderBy: { createdAt: "desc" },
      take: HISTORY_SHOWN,
      select: { id: true, createdAt: true, success: true, reason: true, ip: true, userAgent: true },
    }),
    prisma.auditLog.findMany({
      where: { userId: user.id, familyId: null, entity: "User" },
      orderBy: { createdAt: "desc" },
      take: CHANGES_SHOWN,
      select: { id: true, action: true, summary: true, createdAt: true },
    }),
    loadFailureAlert(user, now),
  ]);

  return (
    <>
      <PageHeader
        back="/seguranca"
        backLabel="Segurança"
        title="Aparelhos e acessos"
        subtitle="Veja quando e de onde sua conta foi usada."
      />

      <div className="space-y-7">
        {sp.saiu && (
          <Notice tone="pos" title="Pronto! Os outros aparelhos saíram da conta.">
            Quem estava conectado em outro celular ou computador vai precisar entrar de novo com a senha. Este aparelho continua
            conectado.
          </Notice>
        )}
        {sp.erro && (
          <Notice tone="danger" title="Não foi possível agora.">
            Tente de novo em instantes.
          </Notice>
        )}

        {fails && (
          <Notice tone="warn" title="Atenção às tentativas que deram errado">
            Houve {failureAlertText(fails.count)} Se não reconhece alguma delas, troque a senha e saia de todos os aparelhos.
            <span className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
              <Link href="/seguranca/senha" className="link">
                Trocar a senha
              </Link>
              <Link href="/seguranca/duas-etapas" className="link">
                Verificação em duas etapas
              </Link>
            </span>
          </Notice>
        )}

        <Card title="Aparelhos conectados">
          <p className="text-[0.92rem] mb-2">
            Entrou num computador emprestado, perdeu o celular ou acha que alguém está usando a sua conta? Desconecte todos os
            outros aparelhos de uma vez.
          </p>
          <p className="text-[0.85rem] text-muted mb-4">
            Este aparelho continua conectado. Se alguém pode saber a sua senha, troque a senha também: isso já desconecta os
            outros aparelhos.
          </p>
          <div className="space-y-2">
            <form action={signOutEverywhere}>
              <ConfirmSubmit
                className="btn w-full"
                message="Sair de todos os outros aparelhos? Quem estiver conectado em outro celular ou computador vai precisar entrar de novo."
              >
                <Icon name="logout" size={18} /> Sair de todos os outros aparelhos
              </ConfirmSubmit>
            </form>
            <form action={logoutAction}>
              <SubmitButton className="btn btn-secondary w-full" pendingLabel="Saindo…">
                Sair só deste aparelho
              </SubmitButton>
            </form>
          </div>
        </Card>

        <List
          title="Histórico de acessos"
          footer={
            events.length > 0
              ? `${events.length === 1 ? "O acesso mais recente" : `Os ${events.length} acessos mais recentes`}, no horário de Brasília. O IP aparece incompleto para proteger a sua privacidade.`
              : undefined
          }
        >
          {events.length === 0 ? (
            <EmptyState emoji="🕒">
              Ainda não há acessos registrados. Cada entrada na conta (e cada tentativa que der errado) vai aparecer aqui, com
              data, aparelho e parte do endereço de internet (IP).
            </EmptyState>
          ) : (
            events.map((e) => {
              const device = describeDevice(e.userAgent);
              const ip = maskIp(e.ip);
              return (
                <div key={e.id} className="row !items-start">
                  <span className="avatar" aria-hidden="true">
                    {device.emoji}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className={`font-medium ${e.success ? "" : "text-neg"}`}>{loginReasonLabel(e.reason)}</span>
                      <span className={`chip ${e.success ? "chip-pos" : "chip-warn"}`}>
                        {e.success ? "Deu certo" : "Deu errado"}
                      </span>
                    </div>
                    <div className="text-[0.82rem] text-muted">{whenLabel(e.createdAt, now)}</div>
                    <div className="text-[0.82rem] text-muted break-words">
                      {device.label}
                      {ip && <span className="num"> · IP {ip}</span>}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </List>

        <List
          title="Mudanças na segurança da conta"
          footer={
            changes.length > 0 ? (changes.length === 1 ? "A mudança mais recente." : `As ${changes.length} mudanças mais recentes.`) : undefined
          }
        >
          {changes.length === 0 ? (
            <EmptyState emoji="🛡️">
              Nenhuma mudança ainda. Quando você trocar a senha, ativar a verificação em duas etapas ou baixar seus dados, fica
              registrado aqui.
            </EmptyState>
          ) : (
            changes.map((c) => (
              <div key={c.id} className="row">
                <StatusIcon status="info" icon="shield" />
                <div className="flex-1 min-w-0">
                  <div className="font-medium">{securityChangeLabel(c.action, c.summary)}</div>
                  <div className="text-[0.82rem] text-muted">{whenLabel(c.createdAt, now)}</div>
                </div>
              </div>
            ))
          )}
        </List>
      </div>
    </>
  );
}
