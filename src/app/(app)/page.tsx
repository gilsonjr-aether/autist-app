import { requireActiveChild } from "@/lib/access";
import { loadHomeData } from "@/lib/home";
import { firstStepsOnTop, greetingLine, savedIdParam, todayLabel } from "@/lib/home-logic";
import { HealthDisclaimer, PageHeader } from "@/components/ui";
import { QuickMood } from "@/components/diario/quick-mood";
import { HowDidItGo, TodayAgenda } from "@/components/home/agenda-today";
import { MedsToday } from "@/components/home/meds-today";
import { RoutineNow } from "@/components/home/routine-now";
import { WeekSummary } from "@/components/home/week-summary";
import { HomeAlerts, SavedNotice } from "@/components/home/home-alerts";
import { FirstStepsCard } from "@/components/home/first-steps";
import { Shortcuts } from "@/components/home/shortcuts";
import { EmergencyBar } from "@/components/home/emergency-bar";

export const metadata = { title: "Início" };

type SP = { salvo?: string | string[] };

/**
 * Painel do dia da criança ativa: humor rápido, atalhos, agenda de hoje,
 * remédios, rotina do horário, avisos, resumo da semana e primeiros passos.
 */
export default async function HomePage({ searchParams }: { searchParams: Promise<SP> }) {
  const { ctx, child } = await requireActiveChild();
  const sp = await searchParams;
  const data = await loadHomeData(ctx, child, { savedId: savedIdParam(sp.salvo) });
  const { now, childName: name, firstSteps: fs } = data;
  const stepsOnTop = firstStepsOnTop(fs);

  return (
    <>
      <PageHeader title={greetingLine(now, ctx.user.name)} subtitle={todayLabel(now)} />

      <div className="space-y-7">
        {data.saved && <SavedNotice saved={data.saved} />}

        {ctx.canEdit && <QuickMood childId={child.id} childName={name} back="/" />}

        {stepsOnTop && <FirstStepsCard fs={fs} />}

        <Shortcuts canEdit={ctx.canEdit} />

        <TodayAgenda occurrences={data.todayOccurrences} attendance={data.attendance} now={now} canEdit={ctx.canEdit} />

        {data.meds && (
          <MedsToday
            childId={child.id}
            today={data.today}
            doses={data.meds.doses}
            recorded={data.meds.recorded}
            total={data.meds.total}
            canEdit={ctx.canEdit}
          />
        )}

        {ctx.canEdit && <HowDidItGo pending={data.pending} now={now} />}

        <RoutineNow
          childName={name}
          period={data.routines.period}
          total={data.routines.total}
          routines={data.routines.forNow}
          canEdit={ctx.canEdit}
        />

        <HomeAlerts docs={data.alerts.docs} pendingQuestions={data.alerts.pendingQuestions} showCheckin={data.alerts.showCheckin} />

        <WeekSummary
          logs={data.week.logs}
          crises={data.week.crises}
          previousCrises={data.week.previousCrises}
          insights={data.week.insights}
          hasLogs={data.week.hasLogs}
          canEdit={ctx.canEdit}
        />

        {!stepsOnTop && <FirstStepsCard fs={fs} />}

        <HealthDisclaimer className="px-1" />

        <EmergencyBar />
      </div>
    </>
  );
}
