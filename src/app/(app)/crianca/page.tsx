import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireActiveChild } from "@/lib/access";
import { Card, List, Notice, PageHeader, ProgressBar } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ArchivedChildren } from "@/components/crianca/archived-children";
import { COMMUNICATION, DIAGNOSIS_STATUS, SUPPORT_LEVELS, labelOf } from "@/lib/constants";
import { PROFILE_FIELDS, ageText, callName, profileCompleteness } from "@/lib/crianca-profile";
import { formatDate } from "@/lib/dates";
import { decryptProfile } from "./_lib/profile";

export const metadata = { title: "Criança" };

type SearchParams = Promise<{ salvo?: string; nova?: string; arquivada?: string; restaurada?: string; excluida?: string }>;

function InfoRow({ emoji, label, children }: { emoji: string; label: string; children: React.ReactNode }) {
  return (
    <div className="row !items-start">
      <span className="avatar !w-8 !h-8 text-base" aria-hidden="true">
        {emoji}
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-[0.75rem] text-muted">{label}</div>
        <div className="text-[0.95rem]">{children}</div>
      </div>
    </div>
  );
}

export default async function ChildPage({ searchParams }: { searchParams: SearchParams }) {
  const { ctx, child } = await requireActiveChild();
  const sp = await searchParams;
  const name = callName(child);
  const profile = decryptProfile(child);
  const completeness = profileCompleteness(profile);
  const age = ageText(child.birthDate);
  const archived = ctx.isOwner
    ? await prisma.child.findMany({
        where: { familyId: ctx.family.id, archivedAt: { not: null } },
        select: { id: true, name: true, nickname: true, emoji: true, color: true, archivedAt: true },
        orderBy: { archivedAt: "desc" },
        take: 50,
      })
    : [];

  return (
    <>
      <PageHeader title="Criança" subtitle="A ficha de quem você cuida, num lugar só." />

      <div className="space-y-7">
        {sp.salvo && <Notice tone="pos" title="Ficha salva! 💙">As mudanças já aparecem para toda a família.</Notice>}
        {sp.nova && (
          <Notice tone="pos" title="Pronto, cadastro feito! 💙">
            Agora o app mostra as informações de {name}. Para trocar de criança, use o botão no topo da tela.
          </Notice>
        )}
        {sp.restaurada && <Notice tone="pos" title="Criança restaurada.">Os registros que já existiam continuam aqui.</Notice>}
        {sp.arquivada && (
          <Notice title="Criança arquivada.">Os registros dela ficam guardados. Você pode restaurar quando quiser, logo abaixo.</Notice>
        )}
        {sp.excluida && <Notice tone="pos" title="Dados excluídos.">A ficha e todos os registros daquela criança foram apagados.</Notice>}

        <section className="card overflow-hidden" aria-label={`Sobre ${name}`}>
          <div className="p-5 flex items-center gap-4" style={{ background: `${child.color}1f` }}>
            <span
              className="w-16 h-16 rounded-full flex items-center justify-center text-4xl shrink-0"
              style={{ background: `${child.color}33` }}
              aria-hidden="true"
            >
              {child.emoji}
            </span>
            <div className="min-w-0">
              <h2 className="display text-2xl leading-tight break-words">{child.name}</h2>
              {child.nickname && <p className="text-muted">“{child.nickname}”</p>}
              {age && <p className="text-[0.95rem] mt-0.5">{age}</p>}
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {ctx.canEdit && (
            <Link href="/crianca/editar" className="btn sm:col-span-2">
              <Icon name="pencil" size={18} /> Editar ficha
            </Link>
          )}
          <Link href="/crianca/cartao" className={`btn btn-secondary ${ctx.canEdit ? "" : "sm:col-span-2"}`}>
            <Icon name="card" size={18} /> Cartão de apresentação
          </Link>
          {ctx.canEdit && (
            <Link href="/crianca/nova" className="btn btn-secondary">
              <Icon name="plus" size={18} /> Adicionar outra criança
            </Link>
          )}
        </div>

        <List title="Dados básicos">
          <InfoRow emoji="🎂" label="Idade">
            {child.birthDate ? (
              <>
                {age}{" "}
                <span className="text-muted text-[0.85rem]">· nasceu em {formatDate(child.birthDate)}</span>
              </>
            ) : (
              <span className="text-muted">Data de nascimento não informada</span>
            )}
          </InfoRow>
          <InfoRow emoji="🧩" label="Diagnóstico">
            {labelOf(DIAGNOSIS_STATUS, child.diagnosisStatus)}
            {child.diagnosisDate && <span className="text-muted text-[0.85rem]"> · desde {formatDate(child.diagnosisDate)}</span>}
          </InfoRow>
          <InfoRow emoji="🤝" label="Nível de suporte">
            {child.supportLevel ? labelOf(SUPPORT_LEVELS, child.supportLevel) : <span className="text-muted">Não informado</span>}
          </InfoRow>
          <InfoRow emoji="💬" label="Comunicação">
            {child.communication ? labelOf(COMMUNICATION, child.communication) : <span className="text-muted">Não informada</span>}
          </InfoRow>
          <InfoRow emoji="🏫" label="Escola">
            {child.school || child.schoolGrade ? (
              [child.school, child.schoolGrade].filter(Boolean).join(" · ")
            ) : (
              <span className="text-muted">Não informada</span>
            )}
          </InfoRow>
        </List>

        {completeness.filled < completeness.total && (
          <Card>
            <div className="flex items-baseline justify-between gap-2 mb-2">
              <span className="font-medium">Ficha preenchida</span>
              <span className="num text-muted text-[0.9rem]">
                {completeness.filled} de {completeness.total}
              </span>
            </div>
            <ProgressBar pct={completeness.pct} />
            <p className="text-[0.85rem] text-muted mt-2">
              Quanto mais completa, mais fácil para a escola, a babá e a equipe cuidarem de {name} do jeito certo.
              {ctx.canEdit && (
                <>
                  {" "}
                  <Link href="/crianca/editar#cf-ficha" className="link">
                    Completar agora
                  </Link>
                </>
              )}
            </p>
          </Card>
        )}

        <section aria-labelledby="ficha" className="space-y-3">
          <h2 id="ficha" className="section-title">
            Ficha
          </h2>
          {PROFILE_FIELDS.map((f) => {
            const value = profile[f.key];
            return (
              <div key={f.key} className="card p-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <span aria-hidden="true">{f.emoji}</span> {f.title}
                </h3>
                {value ? (
                  <p className="mt-1.5 whitespace-pre-wrap break-words text-[0.95rem]">{value}</p>
                ) : (
                  <p className="mt-1.5 text-[0.9rem] text-muted">
                    {f.empty}{" "}
                    {ctx.canEdit && (
                      <Link href={`/crianca/editar#f-${f.key}`} className="link">
                        Preencher
                      </Link>
                    )}
                  </p>
                )}
              </div>
            );
          })}
          <p className="section-footer">🔒 Os textos da ficha ficam protegidos com criptografia. Só quem está na família vê.</p>
        </section>

        {ctx.isOwner && <ArchivedChildren items={archived} />}
      </div>
    </>
  );
}
