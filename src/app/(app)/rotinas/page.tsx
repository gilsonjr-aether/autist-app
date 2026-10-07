import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireActiveChild } from "@/lib/access";
import { addDays } from "@/lib/dates";
import {
  childDisplayName,
  countCompletions,
  firstParam,
  groupRoutines,
  isSafeId,
  recentWindowStart,
} from "@/lib/routines";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { RoutineCard, type RoutineCardData } from "@/components/rotinas/routine-card";
import { TemplateGallery } from "@/components/rotinas/template-gallery";

export const metadata = { title: "Rotinas" };

const PREVIEW = 6;
/** Limite de segurança na contagem da semana (uma família usa bem menos). */
const RUNS_CAP = 5000;

type SP = {
  salvo?: string | string[];
  excluida?: string | string[];
  erro?: string | string[];
};

export default async function RoutinesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { ctx, child } = await requireActiveChild();
  const sp = await searchParams;
  const salvoRaw = firstParam(sp.salvo);
  const salvo = isSafeId(salvoRaw) ? salvoRaw : undefined;
  const excluida = firstParam(sp.excluida) === "1";
  const erro = firstParam(sp.erro);
  const name = childDisplayName(child);
  const now = new Date();
  const since = recentWindowStart(now);

  const [routines, runs] = await Promise.all([
    prisma.routine.findMany({
      where: { childId: child.id, child: { familyId: ctx.family.id } },
      orderBy: { title: "asc" },
      select: {
        id: true,
        title: true,
        kind: true,
        period: true,
        emoji: true,
        _count: { select: { steps: true } },
        steps: { orderBy: { position: "asc" }, take: PREVIEW, select: { emoji: true } },
      },
    }),
    prisma.routineRun.findMany({
      where: { completedAt: { gte: since }, routine: { childId: child.id, child: { familyId: ctx.family.id } } },
      select: { routineId: true, completedAt: true },
      orderBy: { completedAt: "desc" },
      take: RUNS_CAP,
    }),
  ]);

  // Até amanhã: cobre conclusões gravadas com o relógio do servidor um pouco à frente.
  const counts = countCompletions(runs, since, addDays(now, 1));
  const cards: RoutineCardData[] = routines.map((r) => ({
    id: r.id,
    title: r.title,
    kind: r.kind,
    period: r.period,
    emoji: r.emoji,
    stepCount: r._count.steps,
    previewEmojis: r.steps.map((s) => s.emoji),
    recentRuns: counts.get(r.id) ?? 0,
  }));
  const groups = groupRoutines(cards);
  const saved = salvo ? cards.find((c) => c.id === salvo) : undefined;
  const weekTotal = [...counts.values()].reduce((a, b) => a + b, 0);

  return (
    <>
      <PageHeader
        title="Rotinas"
        subtitle={`Rotinas visuais, histórias sociais e primeiro/depois para ${name}.`}
        action={
          ctx.canEdit ? (
            <Link href="/rotinas/nova" className="btn btn-tinted btn-icon" aria-label="Nova rotina">
              <Icon name="plus" size={22} stroke={2} />
            </Link>
          ) : undefined
        }
      />

      <div className="space-y-7">
        {saved && (
          <Notice tone="pos" title="Rotina salva!" className="toast">
            <span className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
              <Link href={`/rotina/${saved.id}`} className="link">
                ▶ Abrir com a criança
              </Link>
              <Link href={`/rotinas/${saved.id}/imprimir`} className="link">
                Imprimir
              </Link>
            </span>
          </Notice>
        )}
        {excluida && (
          <Notice tone="pos" className="toast">
            Rotina excluída.
          </Notice>
        )}
        {erro === "permissao" && (
          <Notice tone="warn" title="Acesso somente de leitura">
            Você pode usar as rotinas, mas não mudar. Se precisar, peça para a pessoa responsável pela família mudar o seu
            acesso.
          </Notice>
        )}
        {erro && erro !== "permissao" && (
          <Notice tone="warn">Não foi possível concluir agora. Confira a sua internet e tente de novo em instantes.</Notice>
        )}

        {cards.length === 0 ? (
          <Card>
            <EmptyState
              emoji="🗓️"
              action={
                ctx.canEdit ? (
                  <div className="flex flex-col sm:flex-row gap-2 justify-center">
                    <Link href="#modelos" className="btn">
                      Ver modelos prontos
                    </Link>
                    <Link href="/rotinas/nova" className="btn btn-secondary">
                      <Icon name="plus" size={18} stroke={2} /> Criar do zero
                    </Link>
                  </div>
                ) : undefined
              }
            >
              Rotinas visuais mostram, com figuras, o que vem agora e o que vem depois. Isso deixa o dia mais previsível e
              ajuda nas trocas de atividade.{" "}
              {ctx.canEdit
                ? `Crie a primeira para ${name} e abra com a criança: ela segue passo a passo, em tela cheia.`
                : `Ainda não há rotinas para ${name}. Quem cuida da família pode criar.`}
            </EmptyState>
          </Card>
        ) : (
          <>
            <p className="text-[0.9rem] text-muted -mt-3 ml-1">
              {weekTotal > 0
                ? `${weekTotal} ${weekTotal === 1 ? "conclusão" : "conclusões"} nos últimos 7 dias. 💙`
                : "Toque em “Abrir com a criança” para seguir a rotina juntos, em tela cheia."}
            </p>
            {groups.map((g) => (
              <section key={g.key} aria-labelledby={`grupo-${g.key}`} className="space-y-2">
                <h2 id={`grupo-${g.key}`} className="section-title">
                  <span aria-hidden="true">{g.emoji} </span>
                  {g.title}
                </h2>
                <div className="space-y-2">
                  {g.items.map((r) => (
                    <RoutineCard key={r.id} routine={r} canEdit={ctx.canEdit} highlight={r.id === saved?.id} />
                  ))}
                </div>
              </section>
            ))}
          </>
        )}

        {ctx.canEdit && <TemplateGallery childId={child.id} childName={name} expanded={cards.length === 0} />}

        <Card title="Dicas">
          <ul className="space-y-2 text-[0.9rem]">
            <li>
              <span aria-hidden="true">🖨️ </span>Imprima os cartões e cole na parede, na geladeira ou no banheiro, na altura dos
              olhos da criança.
            </li>
            <li>
              <span aria-hidden="true">📖 </span>Leia a história social alguns dias antes da situação nova, com calma, mais de uma
              vez.
            </li>
            <li>
              <span aria-hidden="true">🔁 </span>Use a mesma rotina todos os dias. Mudou algo? Mostre a mudança antes de acontecer.
            </li>
          </ul>
        </Card>
      </div>
    </>
  );
}
