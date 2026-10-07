import Link from "next/link";
import { Card, EmptyState } from "@/components/ui";
import { kindOption, stepCountLabel } from "@/lib/routines";
import { ROUTINES_ON_HOME, periodText, type NowPeriod } from "@/lib/home-logic";
import type { HomeRoutine } from "@/lib/home";

/** "Rotina agora": rotinas visuais que combinam com o horário, prontas para abrir no modo criança. */
export function RoutineNow({
  childName,
  period,
  total,
  routines,
  canEdit,
}: {
  childName: string;
  period: NowPeriod;
  /** Quantas rotinas a criança tem (todas, de qualquer período). */
  total: number;
  /** Rotinas deste período ou de qualquer hora, já em ordem. */
  routines: HomeRoutine[];
  canEdit: boolean;
}) {
  // Quem só visualiza não cria rotina: sem nenhuma, a seção não aparece.
  if (total === 0 && !canEdit) return null;
  const p = periodText(period);
  const shown = routines.slice(0, ROUTINES_ON_HOME);

  return (
    <section aria-labelledby="rotina-agora-title">
      <div className="flex items-end justify-between gap-2 mb-2">
        <h2 id="rotina-agora-title" className="section-title !mb-0">
          Rotina agora{" "}
          <span className="normal-case tracking-normal font-medium">
            · <span aria-hidden="true">{p.emoji}</span> {p.label}
          </span>
        </h2>
        {total > 0 && (
          <Link href="/rotinas" className="link text-[0.9rem] mr-1 py-1">
            Ver rotinas
          </Link>
        )}
      </div>

      {total === 0 ? (
        <Card>
          <EmptyState
            emoji="🧩"
            action={
              <Link href="/rotinas" className="btn">
                Criar a primeira rotina
              </Link>
            }
          >
            Rotinas com figuras ajudam {childName} a saber o que vem agora: acordar, escovar os dentes, sair para a escola. Dá
            para começar por um modelo pronto.
          </EmptyState>
        </Card>
      ) : shown.length === 0 ? (
        <div className="card p-4 text-[0.95rem] text-muted">
          Nenhuma rotina para a {p.noun}.{" "}
          <Link href="/rotinas" className="link">
            Ver todas as rotinas
          </Link>
        </div>
      ) : (
        <div className="list">
          {shown.map((r, i) => {
            const kind = kindOption(r.kind);
            return (
              <div key={r.id} className="row flex-col !items-stretch !gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={i === 0 ? "text-[2.2rem] leading-none" : "avatar"} aria-hidden="true">
                    {r.emoji}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className={`block truncate ${i === 0 ? "font-semibold text-[1.05rem]" : "font-medium"}`}>{r.title}</span>
                    <span className="block text-[0.8rem] text-muted truncate">
                      {kind.label} · {stepCountLabel(r.kind, r.stepCount)}
                    </span>
                  </span>
                </div>
                <Link
                  href={`/rotina/${r.id}`}
                  className={i === 0 ? "btn btn-lg w-full" : "btn btn-tinted w-full"}
                  aria-label={`Abrir ${r.title} com ${childName} no modo criança`}
                >
                  <span aria-hidden="true">▶</span> Abrir com {childName}
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
