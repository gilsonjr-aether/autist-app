import Link from "next/link";
import { getChildren, requireFamily } from "@/lib/access";
import { decryptOpt } from "@/lib/crypto";
import { Card, Chip, EmptyState, Notice, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { groupContactsByKind, mailtoHref, telHref, whatsappHref } from "@/lib/saude-contacts";
import { loadContacts } from "../_lib/data";

export const metadata = { title: "Equipe" };

type SearchParams = Promise<{ salvo?: string; excluido?: string }>;

export default async function TeamPage({ searchParams }: { searchParams: SearchParams }) {
  const ctx = await requireFamily();
  const sp = await searchParams;
  const [contacts, children] = await Promise.all([loadContacts(ctx.family.id), getChildren(ctx.family.id)]);
  const childName = new Map(children.map((c) => [c.id, c.nickname || c.name.split(" ")[0]]));
  const groups = groupContactsByKind(contacts);
  const emergencyCount = contacts.filter((c) => c.isEmergency).length;

  return (
    <>
      <PageHeader
        title="Equipe"
        back="/saude"
        backLabel="Saúde"
        subtitle="Terapeutas, médicos, escola e a rede de apoio, com telefone e WhatsApp à mão."
        action={
          ctx.canEdit && contacts.length > 0 ? (
            <Link href="/saude/equipe/novo" className="btn">
              <Icon name="plus" size={18} stroke={2.2} /> Novo
            </Link>
          ) : undefined
        }
      />

      <div className="space-y-7">
        {sp.salvo && <Notice tone="pos" title="Contato salvo!">Ele também aparece para escolher na agenda.</Notice>}
        {sp.excluido && (
          <Notice tone="pos" title="Contato excluído.">
            Compromissos ligados a ele continuam na agenda, só sem o nome do profissional.
          </Notice>
        )}

        {contacts.length === 0 ? (
          <Card>
            <EmptyState
              emoji="👥"
              action={
                ctx.canEdit ? (
                  <Link href="/saude/equipe/novo" className="btn btn-lg">
                    + Cadastrar o primeiro contato
                  </Link>
                ) : undefined
              }
            >
              Junte aqui quem cuida junto: fono, TO, psicóloga, neuropediatra, a escola, a avó. Com um toque você liga ou chama
              no WhatsApp — e os contatos de emergência vão para o cartão de apresentação.
              {!ctx.canEdit && " Quando alguém da família cadastrar, aparece aqui."}
            </EmptyState>
          </Card>
        ) : (
          <>
            {emergencyCount === 0 && ctx.canEdit && (
              <Notice title="Nenhum contato de emergência">
                Marque “Contato de emergência” em quem pode ser chamado se algo acontecer. Eles aparecem no{" "}
                <Link href="/crianca/cartao" className="link">
                  cartão de apresentação
                </Link>
                .
              </Notice>
            )}
            {groups.map((g) => (
              <section key={g.kind.value} aria-labelledby={`grupo-${g.kind.value}`}>
                <h2 id={`grupo-${g.kind.value}`} className="section-title">
                  <span aria-hidden="true">{g.kind.emoji}</span> {g.kind.label}
                </h2>
                <div className="list">
                  {g.items.map((c) => {
                    const tel = telHref(c.phone);
                    const wa = whatsappHref(c.phone);
                    const mail = mailtoHref(c.email);
                    const notes = decryptOpt(c.notes);
                    const forChild = c.childId ? childName.get(c.childId) : null;
                    return (
                      <div key={c.id} className="row flex-col !items-stretch !gap-2.5">
                        <div className="flex items-start gap-3">
                          <span className="avatar" aria-hidden="true">
                            {g.kind.emoji}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold break-words">{c.name}</p>
                            <div className="flex flex-wrap gap-1.5 mt-0.5">
                              {c.isEmergency && <Chip tone="warn">🚨 Emergência</Chip>}
                              {forChild && <Chip>Atende {forChild}</Chip>}
                              {c.phone && <span className="text-[0.85rem] text-muted num">{c.phone}</span>}
                            </div>
                          </div>
                          {ctx.canEdit && (
                            <Link href={`/saude/equipe/${c.id}/editar`} className="btn btn-ghost btn-icon shrink-0" aria-label={`Editar ${c.name}`}>
                              <Icon name="pencil" size={18} />
                            </Link>
                          )}
                        </div>
                        {(tel || wa || mail) && (
                          <div className="flex flex-wrap gap-2">
                            {tel && (
                              <a href={tel} className="btn btn-sm btn-tinted">
                                <Icon name="phone" size={16} /> Ligar
                              </a>
                            )}
                            {wa && (
                              <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-secondary">
                                💬 WhatsApp
                              </a>
                            )}
                            {mail && (
                              <a href={mail} className="btn btn-sm btn-secondary">
                                ✉️ E-mail
                              </a>
                            )}
                          </div>
                        )}
                        {c.email && !mail && <p className="text-[0.85rem] text-muted break-all">{c.email}</p>}
                        {c.address && <p className="text-[0.85rem] text-muted break-words">📍 {c.address}</p>}
                        {notes && (
                          <details>
                            <summary className="text-[0.85rem] text-accent font-medium min-h-[32px] flex items-center">Observações</summary>
                            <p className="text-[0.9rem] whitespace-pre-wrap break-words pt-1">{notes}</p>
                          </details>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
            <p className="text-[0.8rem] text-muted text-center">🔒 As observações ficam protegidas com criptografia.</p>
          </>
        )}
      </div>
    </>
  );
}
