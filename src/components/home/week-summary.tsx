import Link from "next/link";
import { Card, EmptyState } from "@/components/ui";
import { crisisTrend, plural } from "@/lib/home-logic";

/**
 * "Esta semana": crises dos últimos 7 dias comparadas com os 7 anteriores e
 * as primeiras frases dos padrões. Só descreve os registros; não interpreta.
 */
export function WeekSummary({
  logs,
  crises,
  previousCrises,
  insights,
  hasLogs,
  canEdit,
}: {
  /** Registros nos últimos 7 dias. */
  logs: number;
  crises: number;
  previousCrises: number;
  insights: string[];
  /** Algum registro nas duas últimas semanas. */
  hasLogs: boolean;
  canEdit: boolean;
}) {
  const trend = crisisTrend(crises, previousCrises);
  const toneClass = trend.tone === "pos" ? "text-pos" : trend.tone === "warn" ? "text-warn" : "text-muted";

  return (
    <section aria-labelledby="semana-title">
      <div className="flex items-end justify-between gap-2 mb-2">
        <h2 id="semana-title" className="section-title !mb-0">
          Esta semana
        </h2>
        {hasLogs && (
          <Link href="/padroes" className="link text-[0.9rem] mr-1 py-1">
            Ver padrões
          </Link>
        )}
      </div>
      {!hasLogs ? (
        <Card>
          <EmptyState
            emoji="📊"
            action={
              canEdit ? (
                <Link href="/diario/novo" className="btn btn-tinted">
                  Fazer um registro
                </Link>
              ) : undefined
            }
          >
            Com alguns registros no diário, aqui aparece o resumo da semana: crises, sono e o que tem ajudado.
          </EmptyState>
        </Card>
      ) : (
        <div className="card p-4 space-y-3">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[0.8rem] text-muted">Crises nos últimos 7 dias</p>
              <p className="num text-3xl font-bold tracking-tight">{crises}</p>
            </div>
            <p className={`text-[0.85rem] font-medium text-right max-w-[60%] ${toneClass}`}>
              {trend.direction !== "same" && <span aria-hidden="true">{trend.arrow} </span>}
              {trend.text}
            </p>
          </div>
          {insights.length > 0 && (
            <ul className="space-y-1.5 text-[0.92rem]">
              {insights.map((text) => (
                <li key={text} className="flex gap-2">
                  <span aria-hidden="true" className="text-accent">
                    •
                  </span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-[0.78rem] text-muted">
            {plural(logs, "registro", "registros")} na semana. São anotações da família, não um diagnóstico.
          </p>
        </div>
      )}
    </section>
  );
}
