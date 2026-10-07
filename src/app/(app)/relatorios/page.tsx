import Link from "next/link";
import Form from "next/form";
import { prisma } from "@/lib/db";
import { requireActiveChild } from "@/lib/access";
import { childCallName } from "@/lib/diary";
import { todayKey } from "@/lib/dates";
import { REPORT_PRESETS, presetRange, rangeFromKeys, reportHref } from "@/lib/report-utils";
import { Card, HealthDisclaimer, LinkRow, List, Notice, PageHeader } from "@/components/ui";
import { Icon, RowIcon } from "@/components/icons";

export const metadata = { title: "Relatórios" };

const USES = [
  { emoji: "🩺", title: "Leve na consulta", text: "Imprima ou salve em PDF. Em poucos minutos o médico vê o mês inteiro." },
  { emoji: "💬", title: "Mande para a terapeuta", text: "Crie um link de leitura que expira sozinho, sem ela precisar de conta." },
  { emoji: "🧠", title: "Não dependa da memória", text: "Crises, sono, humor, remédios, presença nas terapias e perguntas, tudo junto." },
];

export default async function ReportsPage() {
  const { ctx, child } = await requireActiveChild();
  const name = childCallName(child);
  const now = new Date();
  const today = todayKey(now);
  const custom = presetRange(30, now);
  const last30 = rangeFromKeys(custom.de, custom.ate);

  const [activeLinks, recentLogs] = await Promise.all([
    prisma.shareLink.count({ where: { childId: child.id, revokedAt: null, expiresAt: { gt: now } } }),
    prisma.logEntry.count({ where: { childId: child.id, occurredAt: { gte: last30.from, lt: last30.to } } }),
  ]);

  return (
    <>
      <PageHeader
        title="Relatórios"
        subtitle={`Um resumo dos registros de ${name} para levar à consulta ou mandar para a terapeuta.`}
      />

      <div className="space-y-7">
        {recentLogs === 0 && (
          <Notice title="O relatório fica melhor com o diário em dia">
            Ainda não há registros do diário nos últimos 30 dias. Você já pode gerar o relatório (ele mostra remédios,
            terapias e perguntas), mas crises, sono e humor aparecem conforme você registra.
            {ctx.canEdit && (
              <>
                {" "}
                <Link href="/diario/novo" className="link">
                  Registrar agora
                </Link>
              </>
            )}
          </Notice>
        )}

        <Card title="Para que serve">
          <ul className="space-y-3">
            {USES.map((u) => (
              <li key={u.title} className="flex gap-3">
                <span className="text-2xl leading-none pt-0.5" aria-hidden="true">
                  {u.emoji}
                </span>
                <span>
                  <span className="block font-semibold">{u.title}</span>
                  <span className="block text-[0.9rem] text-muted">{u.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <section aria-labelledby="periodo" className="space-y-2">
          <h2 id="periodo" className="section-title">
            Escolha o período
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {REPORT_PRESETS.map((p) => {
              const r = presetRange(p.days, now);
              return (
                <Link key={p.days} href={reportHref(r.de, r.ate)} className="tile">
                  <Icon name="file" size={24} className="text-accent" />
                  <span>
                    <span className="block">{p.label}</span>
                    <span className="block text-[0.78rem] text-muted font-normal mt-0.5">{p.hint}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        <Card title="Outras datas">
          <Form action="/relatorios/ver" className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="rel-de">De</label>
                <input id="rel-de" name="de" type="date" className="input" defaultValue={custom.de} max={today} required />
              </div>
              <div>
                <label htmlFor="rel-ate">Até</label>
                <input id="rel-ate" name="ate" type="date" className="input" defaultValue={custom.ate} max={today} required />
              </div>
            </div>
            <p className="text-[0.8rem] text-muted -mt-2 ml-0.5">Até 1 ano. Por exemplo: desde a última consulta.</p>
            <button className="btn btn-secondary w-full">Ver relatório dessas datas</button>
          </Form>
        </Card>

        <List
          title="Compartilhar com a equipe"
          footer={
            ctx.canEdit
              ? "O link mostra o relatório sem precisar de conta e para de funcionar sozinho na data que você escolher."
              : "Só quem pode registrar e editar cria links. Você pode ver os links que já existem."
          }
        >
          <LinkRow
            href="/relatorios/compartilhar"
            icon={<RowIcon name="link" color="#3b82a0" />}
            title="Link de leitura para terapeuta ou médico"
            subtitle={
              ctx.canEdit
                ? activeLinks
                  ? "Veja quem tem acesso ou cancele"
                  : "Crie um link seguro que expira"
                : "Veja os links que já existem"
            }
            value={activeLinks ? `${activeLinks} ${activeLinks === 1 ? "ativo" : "ativos"}` : undefined}
          />
        </List>

        <HealthDisclaimer />
      </div>
    </>
  );
}
