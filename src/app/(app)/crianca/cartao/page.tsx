import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireActiveChild } from "@/lib/access";
import { Notice, PageHeader } from "@/components/ui";
import { PrintButton } from "@/components/crianca/print-button";
import { CardSectionPicker } from "@/components/crianca/card-section-picker";
import { CONTACT_KINDS, labelOf } from "@/lib/constants";
import { COMMUNICATION_FIRST_PERSON, ageText, callName } from "@/lib/crianca-profile";
import { CARD_SECTIONS, ageSentence, cardGreeting, parseHiddenSections, type CardSectionKey } from "@/lib/crianca-card";
import { emergencyContacts, telHref } from "@/lib/saude-contacts";
import { formatDate } from "@/lib/dates";
import { decryptProfile } from "../_lib/profile";

export const metadata = { title: "Cartão de apresentação" };

function Section({ emoji, title, tone, children }: { emoji: string; title: string; tone?: "warn"; children: React.ReactNode }) {
  return (
    <section
      className={tone === "warn" ? "rounded-2xl p-4" : ""}
      style={tone === "warn" ? { background: "color-mix(in srgb, var(--warn) 14%, transparent)" } : undefined}
    >
      <h3 className="font-bold text-[1.05rem] flex items-center gap-2 mb-1">
        <span aria-hidden="true">{emoji}</span> {title}
      </h3>
      <div className="text-[1rem] leading-relaxed">{children}</div>
    </section>
  );
}

function Paragraphs({ text }: { text: string }) {
  return <p className="whitespace-pre-wrap break-words">{text}</p>;
}

export default async function PresentationCardPage({ searchParams }: { searchParams: Promise<{ sem?: string | string[] }> }) {
  const { ctx, child } = await requireActiveChild();
  const { sem } = await searchParams;
  const hidden = parseHiddenSections(sem);
  const name = callName(child);
  const profile = decryptProfile(child);
  const age = ageText(child.birthDate);

  const contacts = await prisma.contact.findMany({
    where: { familyId: ctx.family.id, isEmergency: true, OR: [{ childId: null }, { childId: child.id }] },
    select: { id: true, name: true, kind: true, phone: true, isEmergency: true, updatedAt: true },
    orderBy: { name: "asc" },
    take: 20,
  });
  const { guardians, others } = emergencyContacts(contacts);
  // Data das informações do cartão (ficha e contatos), não a de hoje: quem
  // recebe precisa saber se a alergia ou o telefone podem estar desatualizados.
  const updatedAt = new Date(Math.max(child.updatedAt.getTime(), ...contacts.map((c) => c.updatedAt?.getTime() ?? 0)));

  const communicationLine = child.communication ? COMMUNICATION_FIRST_PERSON[child.communication] : undefined;
  const has: Record<CardSectionKey, boolean> = {
    idade: Boolean(age),
    comunicacao: Boolean(communicationLine || profile.communicationTips),
    gosta: Boolean(profile.likes),
    incomoda: Boolean(profile.dislikes),
    sensorial: Boolean(profile.sensory),
    acalma: Boolean(profile.calming),
    alergias: Boolean(profile.allergies),
    contatos: contacts.length > 0,
  };
  const show = (k: CardSectionKey) => has[k] && !hidden.has(k);
  const empty = CARD_SECTIONS.filter((s) => !has[s.key]).map((s) => s.key);
  const profileEmpty = !["comunicacao", "gosta", "incomoda", "sensorial", "acalma", "alergias"].some((k) => has[k as CardSectionKey]);
  const printStyle: React.CSSProperties = { WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" };

  return (
    <>
      <div className="no-print">
        <PageHeader
          title="Cartão de apresentação"
          back="/crianca"
          backLabel="Criança"
          subtitle="Para entregar na escola, para a babá, para um novo terapeuta ou levar na bolsa."
        />
      </div>

      <div className="space-y-5">
        <div className="no-print space-y-4">
          {profileEmpty && (
            <Notice title={`A ficha de ${name} ainda está quase vazia`}>
              O cartão usa o que está na ficha: como se comunica, do que gosta, o que incomoda, o que acalma e alergias.{" "}
              {ctx.canEdit && (
                <Link href="/crianca/editar#cf-ficha" className="link">
                  Preencher a ficha
                </Link>
              )}
            </Notice>
          )}
          <CardSectionPicker key={[...hidden].join(",")} hidden={[...hidden]} empty={empty} />
          <PrintButton className="btn btn-lg w-full" />
        </div>

        <article className="card overflow-hidden" aria-label={`Cartão de apresentação de ${name}`} style={printStyle}>
          <header className="p-5 sm:p-6" style={{ background: `${child.color}26`, borderBottom: `4px solid ${child.color}`, ...printStyle }}>
            <h2 className="display text-[1.7rem] sm:text-3xl leading-tight break-words">{cardGreeting(name, child.emoji)}</h2>
            {show("idade") && <p className="text-[1.05rem] mt-1">{ageSentence(age)}</p>}
            <p className="text-[0.95rem] mt-2">
              {child.diagnosisStatus === "DIAGNOSTICADO" && "Sou uma criança autista. "}
              Este cartão conta um pouco de mim para você me ajudar do jeito certo. 💙
            </p>
          </header>

          <div className="p-5 sm:p-6 space-y-5">
            {show("comunicacao") && (
              <Section emoji="💬" title="Como me comunico">
                {communicationLine && <p>{communicationLine}</p>}
                {profile.communicationTips && <Paragraphs text={profile.communicationTips} />}
              </Section>
            )}
            {show("gosta") && (
              <Section emoji="💛" title="Do que eu gosto">
                <Paragraphs text={profile.likes} />
              </Section>
            )}
            {show("incomoda") && (
              <Section emoji="⚡" title="O que me incomoda">
                <Paragraphs text={profile.dislikes} />
              </Section>
            )}
            {show("sensorial") && (
              <Section emoji="🌈" title="Meus sentidos">
                <Paragraphs text={profile.sensory} />
              </Section>
            )}
            {show("acalma") && (
              <Section emoji="🫧" title="O que me acalma">
                <Paragraphs text={profile.calming} />
              </Section>
            )}
            {show("alergias") && (
              <Section emoji="⚠️" title="Alergias" tone="warn">
                <Paragraphs text={profile.allergies} />
              </Section>
            )}
            {show("contatos") && (
              <Section emoji="📞" title="Em caso de emergência, ligue">
                <ul className="space-y-2 mt-1">
                  {[...guardians, ...others].map((c) => {
                    const href = telHref(c.phone);
                    return (
                      <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span>
                          <span className="font-semibold">{c.name}</span>
                          <span className="text-muted text-[0.9rem]">
                            {" "}
                            · {c.kind === "REDE_APOIO" ? "Rede de apoio" : labelOf(CONTACT_KINDS, c.kind, "Contato")}
                          </span>
                        </span>
                        {c.phone &&
                          (href ? (
                            <a href={href} className="num font-semibold text-[1.05rem]">
                              {c.phone}
                            </a>
                          ) : (
                            <span className="num font-semibold text-[1.05rem]">{c.phone}</span>
                          ))}
                      </li>
                    );
                  })}
                </ul>
              </Section>
            )}
            {!has.contatos && !hidden.has("contatos") && (
              <p className="no-print text-[0.85rem] text-muted">
                📞 Nenhum contato de emergência ainda. Na Equipe, marque “Contato de emergência” em quem pode ser chamado (você,
                o pai, a avó…).{" "}
                {ctx.canEdit && (
                  <Link href="/saude/equipe/novo?tipo=REDE_APOIO&emergencia=1&voltar=/crianca/cartao" className="link">
                    Cadastrar contato
                  </Link>
                )}
              </p>
            )}
          </div>

          <footer className="px-5 sm:px-6 pb-4 text-[0.75rem] text-muted">
            Cartão feito com carinho pela minha família · informações atualizadas em {formatDate(updatedAt)}
          </footer>
        </article>

        <p className="no-print text-[0.8rem] text-muted text-center">
          🔒 Quem recebe o cartão vê só o que está nele. Tirar uma seção daqui não apaga nada da ficha.
        </p>
      </div>
    </>
  );
}
