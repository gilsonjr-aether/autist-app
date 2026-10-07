import { headers } from "next/headers";
import { requireFamily } from "@/lib/access";
import { Card, Notice, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit, SubmitButton } from "@/components/submit-button";
import { CopyLink } from "@/components/agenda/copy-link";
import { rotateCalendarToken } from "@/actions/agenda";
import { buildOrigin, feedLinks } from "@/lib/agenda-view";
import { isStrongCalendarToken } from "@/lib/ics";

export const metadata = { title: "Agenda no celular" };

function Steps({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="space-y-2.5">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3 text-[0.95rem]">
          <span
            className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-[0.8rem] font-bold num"
            style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
            aria-hidden="true"
          >
            {i + 1}
          </span>
          <span className="pt-0.5">{item}</span>
        </li>
      ))}
    </ol>
  );
}

export default async function SubscribePage() {
  const ctx = await requireFamily();
  const h = await headers();
  const origin = buildOrigin(h.get("x-forwarded-proto"), h.get("x-forwarded-host") ?? h.get("host"));
  const token = ctx.family.calendarToken;
  const hasLink = isStrongCalendarToken(token);
  const links = hasLink && origin ? feedLinks(origin, token) : null;

  return (
    <>
      <PageHeader
        title="Agenda no celular"
        back="/agenda"
        backLabel="Agenda"
        subtitle="Assine a agenda da família no calendário do seu celular e receba os lembretes de terapias, consultas e escola."
      />

      <div className="space-y-7">
        {!ctx.canEdit ? (
          <Notice title="Só para quem cuida da família">
            O link do calendário mostra os compromissos de todas as crianças, por isso só aparece para quem pode
            registrar e editar. Se precisar, peça à responsável principal.
          </Notice>
        ) : !hasLink ? (
          <Card title="Seu link">
            <p className="text-[0.95rem] mb-4">
              Para proteger a agenda, o link do calendário é secreto e criado só quando alguém pede.
            </p>
            {ctx.isOwner ? (
              <ActionForm action={rotateCalendarToken}>
                <SubmitButton className="btn btn-lg w-full" pendingLabel="Criando…">
                  Criar o link do calendário
                </SubmitButton>
              </ActionForm>
            ) : (
              <Notice tone="warn">
                O link ainda não foi criado. Peça para a responsável principal da família abrir esta tela e tocar em
                “Criar o link do calendário”.
              </Notice>
            )}
          </Card>
        ) : !links ? (
          <Notice tone="warn">Não foi possível montar o endereço do link agora. Recarregue a página.</Notice>
        ) : (
          <>
            <Card title="Seu link">
              <div className="space-y-4">
                <CopyLink value={links.https} label="Endereço da agenda (para copiar)" />
                <div className="grid sm:grid-cols-2 gap-2">
                  <a href={links.webcal} className="btn btn-tinted">
                    Assinar no iPhone
                  </a>
                  <a href={links.google} className="btn btn-tinted" target="_blank" rel="noopener noreferrer">
                    Abrir no Google Agenda
                  </a>
                </div>
              </div>
            </Card>

            <Notice tone="warn" title="Guarde este link com cuidado">
              Quem tiver o link consegue ver os títulos, horários e locais dos compromissos (as observações nunca vão
              para o celular). Não poste em grupos. Se mandou para alguém por engano, gere um novo link — o antigo para
              de funcionar na hora.
            </Notice>
          </>
        )}

        {ctx.canEdit && (
          <>
            <Card title="No iPhone">
              <Steps
                items={[
                  <>
                    Toque em <strong>Copiar link</strong> acima (ou use <strong>Assinar no iPhone</strong>, que já abre
                    tudo pronto).
                  </>,
                  <>
                    Abra <strong>Ajustes</strong> › <strong>Calendário</strong> › <strong>Contas</strong> ›{" "}
                    <strong>Adicionar Conta</strong> › <strong>Outra</strong>.
                  </>,
                  <>
                    Toque em <strong>Adicionar Calendário Assinado</strong>, cole o link e toque em{" "}
                    <strong>Seguinte</strong> e depois em <strong>Salvar</strong>.
                  </>,
                  <>
                    Pronto: a agenda “Caminho Azul” aparece no app Calendário, com os lembretes que você escolheu em cada
                    compromisso.
                  </>,
                ]}
              />
            </Card>

            <Card title="No Android (Google Agenda)">
              <Steps
                items={[
                  <>
                    No <strong>computador</strong>, abra <strong>calendar.google.com</strong> com a mesma conta Google
                    do celular (ou toque em <strong>Abrir no Google Agenda</strong> acima).
                  </>,
                  <>
                    Na lateral, em <strong>Outras agendas</strong>, clique no <strong>+</strong> ›{" "}
                    <strong>Do URL</strong>.
                  </>,
                  <>
                    Cole o link e clique em <strong>Adicionar agenda</strong>.
                  </>,
                  <>
                    A agenda aparece sozinha no app Google Agenda do celular. Se não aparecer, abra o app › menu ›
                    Configurações e ative a agenda “Caminho Azul”.
                  </>,
                ]}
              />
              <p className="text-[0.8rem] text-muted mt-4">
                No Google Agenda, os avisos de agendas assinadas seguem as notificações padrão da agenda: ative em
                Configurações › Caminho Azul › Notificações.
              </p>
            </Card>

            <Notice title="Quanto tempo demora para atualizar?">
              O celular busca as novidades sozinho, mas pode levar algumas horas (no Google Agenda, às vezes até um dia).
              O que você cadastrar aqui no app sempre aparece aqui na hora.
            </Notice>
          </>
        )}

        {ctx.isOwner && hasLink && (
          <Card title="Trocar o link">
            <p className="text-[0.9rem] text-muted mb-3">
              Gere um novo link se alguém que não deveria ver a agenda recebeu o atual — por exemplo, uma pessoa que
              saiu da família no app. Depois, assine de novo nos celulares da família.
            </p>
            <ActionForm action={rotateCalendarToken}>
              <ConfirmSubmit
                className="btn btn-danger w-full"
                message="Gerar um novo link? O link atual para de funcionar e os celulares que usam a agenda precisarão assinar de novo."
              >
                Gerar novo link
              </ConfirmSubmit>
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}
