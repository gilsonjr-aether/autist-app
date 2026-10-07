import Link from "next/link";
import { prisma } from "@/lib/db";
import { getActiveChild, requireFamily } from "@/lib/access";
import { decryptOpt } from "@/lib/crypto";
import { CONTACT_KINDS, labelOf } from "@/lib/constants";
import {
  HISTORY_DAYS,
  dailyMessage,
  historyDays,
  historyStart,
  supportSignals,
  todayCheckin,
  whatsappPhone,
} from "@/lib/selfcare";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit } from "@/components/submit-button";
import { Icon } from "@/components/icons";
import { CheckinForm } from "@/components/cuidar/checkin-form";
import { CheckinSummary } from "@/components/cuidar/checkin-summary";
import { CrisisLine } from "@/components/cuidar/crisis-line";
import { HistoryChart } from "@/components/cuidar/history-chart";
import { HelpRequest, type HelpContact } from "@/components/cuidar/help-request";
import { SupportCard } from "@/components/cuidar/support-card";
import { deleteMyCheckins } from "@/actions/cuidar";

export const metadata = { title: "Cuidar de mim" };

type SearchParams = Promise<{ refazer?: string; salvo?: string; apagado?: string }>;

export default async function SelfCarePage({ searchParams }: { searchParams: SearchParams }) {
  const ctx = await requireFamily();
  const sp = await searchParams;
  const now = new Date();

  // Check-ins são PESSOAIS: sempre filtrados pela própria pessoa.
  const [checkins, contactsRaw, child] = await Promise.all([
    prisma.selfCareCheckin.findMany({
      where: { userId: ctx.user.id, createdAt: { gte: historyStart(HISTORY_DAYS, now) } },
      orderBy: { createdAt: "asc" },
      select: { id: true, createdAt: true, energy: true, stress: true, sleep: true, support: true, note: true },
    }),
    prisma.contact.findMany({
      where: { familyId: ctx.family.id, OR: [{ kind: "REDE_APOIO" }, { isEmergency: true }], phone: { not: null } },
      select: { id: true, name: true, phone: true, kind: true },
      orderBy: { name: "asc" },
      take: 30,
    }),
    getActiveChild(ctx),
  ]);

  const today = todayCheckin(checkins, now);
  const signals = supportSignals(checkins, now);
  const history = historyDays(checkins, HISTORY_DAYS, now);
  const daysWithCheckin = history.filter((d) => d.checkin).length;
  const redo = Boolean(sp.refazer) && Boolean(today);
  const todayValues = today
    ? {
        energy: today.energy,
        stress: today.stress,
        sleep: today.sleep,
        support: today.support,
        note: decryptOpt(today.note),
      }
    : null;

  const helpContacts: HelpContact[] = contactsRaw.flatMap((c) => {
    const wa = whatsappPhone(c.phone);
    return wa ? [{ id: c.id, name: c.name, waPhone: wa, kindLabel: labelOf(CONTACT_KINDS, c.kind, "Contato") }] : [];
  });
  const childName = child ? child.nickname || child.name.split(" ")[0] : null;

  return (
    <>
      <PageHeader
        title="Cuidar de mim"
        emoji="💛"
        subtitle="Um espaço só seu. Ninguém da família vê o que você registra aqui."
      />

      <div className="space-y-7">
        <CrisisLine />

        {sp.salvo && (
          <Notice tone="pos" title="Check-in guardado. 💙">
            Obrigada por olhar para você hoje. Volte amanhã: em poucos dias dá para ver como a sua semana tem sido.
          </Notice>
        )}
        {sp.apagado && (
          <Notice tone="pos" title="Pronto, seu histórico foi apagado.">
            Os check-ins anteriores não existem mais. Você pode começar de novo quando quiser.
          </Notice>
        )}

        <div className="card p-4 flex gap-3 items-start">
          <span className="text-2xl leading-none" aria-hidden="true">
            🌷
          </span>
          <div>
            <p className="text-[0.75rem] text-muted mb-0.5">Recado de hoje</p>
            <p className="display text-[1.1rem] leading-snug">{dailyMessage(now)}</p>
          </div>
        </div>

        {signals.needsSupport && <SupportCard />}

        <div id="checkin" className="scroll-mt-4">
          {todayValues && today && !redo ? (
            <CheckinSummary checkin={todayValues} at={today.createdAt} />
          ) : (
            <Card title={redo ? "Refazer o check-in de hoje" : "Como você está hoje?"}>
              {!redo && (
                <p className="text-[0.9rem] text-muted mb-5">
                  Leva menos de um minuto. Responda com o que sentir agora — não existe resposta certa.
                </p>
              )}
              <CheckinForm initial={redo ? todayValues : null} redo={redo} />
            </Card>
          )}
        </div>

        <section aria-labelledby="atalhos" className="space-y-2">
          <h2 id="atalhos" className="section-title">
            Para agora
          </h2>
          <div className="grid grid-cols-2 gap-2">
            <Link href="/cuidar/respirar" className="tile">
              <span className="emoji" aria-hidden="true">
                🌬️
              </span>
              <span>
                <span className="block">Respirar 1 minuto</span>
                <span className="block text-[0.78rem] text-muted font-normal mt-0.5">Respiração guiada e aterramento</span>
              </span>
            </Link>
            <a href="#pedir-ajuda" className="tile">
              <span className="emoji" aria-hidden="true">
                🤝
              </span>
              <span>
                <span className="block">Pedir ajuda para alguém</span>
                <span className="block text-[0.78rem] text-muted font-normal mt-0.5">Mensagem pronta no WhatsApp</span>
              </span>
            </a>
            <Link href="/aprender/cuidar-de-quem-cuida" className="tile col-span-2">
              <span className="emoji" aria-hidden="true">
                📖
              </span>
              <span>
                <span className="block">Cuidar de quem cuida</span>
                <span className="block text-[0.78rem] text-muted font-normal mt-0.5">
                  Leitura curta sobre cansaço, culpa e como pedir apoio
                </span>
              </span>
            </Link>
          </div>
        </section>

        <Card
          title={`Últimos ${HISTORY_DAYS} dias`}
          footer={
            daysWithCheckin > 0
              ? `Você fez check-in em ${daysWithCheckin} ${daysWithCheckin === 1 ? "dia" : "dias"} dos últimos ${HISTORY_DAYS}.`
              : undefined
          }
        >
          {daysWithCheckin === 0 ? (
            <EmptyState emoji="📈">
              Aqui aparece como andam sua energia, seu estresse e seu sono. Faça o check-in hoje e nos próximos dias para
              enxergar a sua semana — e perceber quando é hora de pedir apoio.
            </EmptyState>
          ) : (
            <HistoryChart days={history} />
          )}
        </Card>

        <section id="pedir-ajuda" aria-labelledby="pedir-ajuda-titulo" className="space-y-2 scroll-mt-4">
          <h2 id="pedir-ajuda-titulo" className="section-title">
            Pedir ajuda para alguém
          </h2>
          <div className="card p-4 space-y-4">
            <p className="text-[0.9rem] text-muted">
              Pedir ajuda é difícil. Por isso a mensagem já vem escrita: escolha o pedido e a pessoa, confira e envie.
            </p>
            <HelpRequest contacts={helpContacts} childName={childName} />
          </div>
          <p className="section-footer">
            {helpContacts.length === 0
              ? "Ainda não há ninguém da rede de apoio com WhatsApp cadastrado. "
              : "Aparecem aqui as pessoas da rede de apoio e os contatos de emergência com celular. "}
            {ctx.canEdit ? (
              <Link href="/saude/equipe/novo?tipo=REDE_APOIO&voltar=/cuidar" className="link">
                Cadastrar alguém da rede de apoio
              </Link>
            ) : (
              <Link href="/saude/equipe" className="link">
                Ver a equipe e a rede de apoio
              </Link>
            )}
          </p>
        </section>

        <section aria-labelledby="privacidade" className="space-y-2">
          <h2 id="privacidade" className="section-title">
            Sua privacidade
          </h2>
          <div className="card p-4 space-y-3">
            <p className="text-[0.9rem] flex gap-2">
              <Icon name="lock" size={18} className="text-accent shrink-0 mt-0.5" />
              <span>
                Seus check-ins ficam só na sua conta: nem quem é responsável pela família consegue ver. O que você escreve
                fica guardado com criptografia.
              </span>
            </p>
            {daysWithCheckin > 0 && (
              <details>
                <summary className="text-[0.9rem] text-muted min-h-[44px] flex items-center gap-1.5">
                  <Icon name="chevronRight" size={16} stroke={2.2} className="chev rotate-when-open transition-transform" />
                  Apagar meu histórico
                </summary>
                <div className="pt-2">
                  <ActionForm action={deleteMyCheckins} className="space-y-2">
                    <p className="text-[0.85rem] text-muted">
                      Apaga todos os seus check-ins e anotações de Cuidar de mim. Não dá para desfazer.
                    </p>
                    <ConfirmSubmit
                      className="btn btn-danger w-full"
                      message="Apagar todos os seus check-ins e anotações? Não dá para desfazer."
                    >
                      <Icon name="trash" size={18} /> Apagar todos os meus check-ins
                    </ConfirmSubmit>
                  </ActionForm>
                </div>
              </details>
            )}
          </div>
        </section>

        <p className="text-[0.8rem] text-muted">
          O Caminho Azul não faz diagnóstico e não substitui atendimento profissional. Se você não está bem, procure a UBS ou o
          CAPS da sua cidade — e, em risco, ligue 188 (CVV) ou 192 (SAMU).
        </p>
      </div>
    </>
  );
}
