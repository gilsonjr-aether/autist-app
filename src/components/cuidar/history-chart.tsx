import { ENERGY_SCALE, SLEEP_SCALE, STRESS_SCALE, SUPPORT_SCALE, scaleOption, type CheckinLike, type HistoryDay, type Scale } from "@/lib/selfcare";
import { formatWeekdayShort, localWeekday } from "@/lib/dates";

/*
 * Histórico do check-in em barras simples, só com CSS: uma linha por
 * pergunta (energia, estresse, sono), uma barra por dia. Dia sem check-in
 * vira um tracinho. Para leitores de tela vai uma tabela com tudo.
 */

const WEEKDAY_INITIAL = ["D", "S", "T", "Q", "Q", "S", "S"];

const SERIES: { scale: Scale; color: string; hint: string }[] = [
  { scale: ENERGY_SCALE, color: "var(--accent)", hint: "barra alta = mais energia" },
  { scale: STRESS_SCALE, color: "var(--warn)", hint: "barra alta = mais estresse" },
  { scale: SLEEP_SCALE, color: "#7a5ab8", hint: "barra alta = dormiu melhor" },
];

export function HistoryChart<T extends CheckinLike>({ days }: { days: HistoryDay<T>[] }) {
  const lastIndex = days.length - 1;
  return (
    <figure className="space-y-4">
      <div aria-hidden="true" className="space-y-4">
        {SERIES.map(({ scale, color, hint }) => (
          <div key={scale.key}>
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
              <span className="text-[0.85rem] font-semibold">{scale.short}</span>
              <span className="text-[0.72rem] text-muted">{hint}</span>
            </div>
            <div className="flex items-end h-12" style={{ gap: 3 }}>
              {days.map((d) => {
                const v = d.checkin ? (d.checkin[scale.key as "energy" | "stress" | "sleep"] as number) : null;
                const opt = scaleOption(scale, v);
                return (
                  <div
                    key={d.key}
                    className="flex-1 min-w-0 h-full flex items-end justify-center"
                    title={`${formatWeekdayShort(d.date)}: ${opt ? `${opt.emoji} ${opt.label}` : "sem check-in"}`}
                  >
                    <div
                      className="w-full"
                      style={{
                        maxWidth: 22,
                        height: v ? `${(v / 5) * 100}%` : 3,
                        background: v ? color : "var(--fill-strong)",
                        borderRadius: v ? "4px 4px 0 0" : 2,
                      }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="h-px" style={{ background: "var(--separator)" }} />
          </div>
        ))}
        <div className="flex -mt-2" style={{ gap: 3 }}>
          {days.map((d, i) => (
            <div
              key={d.key}
              className={`flex-1 min-w-0 text-center text-[0.68rem] ${i === lastIndex ? "font-bold text-accent" : "text-muted"}`}
            >
              {WEEKDAY_INITIAL[localWeekday(d.date)]}
            </div>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>Seus check-ins dos últimos {days.length} dias</caption>
        <thead>
          <tr>
            <th scope="col">Dia</th>
            <th scope="col">Energia</th>
            <th scope="col">Estresse</th>
            <th scope="col">Sono</th>
            <th scope="col">Apoio</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d, i) => (
            <tr key={d.key}>
              <th scope="row">{i === lastIndex ? "Hoje" : formatWeekdayShort(d.date)}</th>
              {d.checkin ? (
                <>
                  <td>{scaleOption(ENERGY_SCALE, d.checkin.energy)?.label ?? "—"}</td>
                  <td>{scaleOption(STRESS_SCALE, d.checkin.stress)?.label ?? "—"}</td>
                  <td>{scaleOption(SLEEP_SCALE, d.checkin.sleep)?.label ?? "—"}</td>
                  <td>{scaleOption(SUPPORT_SCALE, d.checkin.support)?.label ?? "não respondeu"}</td>
                </>
              ) : (
                <td colSpan={4}>sem check-in</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
