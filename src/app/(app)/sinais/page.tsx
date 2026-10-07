import Link from "next/link";
import { getActiveChild, requireFamily } from "@/lib/access";
import { HealthDisclaimer, Notice, PageHeader } from "@/components/ui";
import { SignsChecklist } from "@/components/content/signs-checklist";
import { EvaluationSteps } from "@/components/content/evaluation-steps";
import { SourcesList } from "@/components/content/sources-list";
import { SIGN_SOURCES, ageBandNote, bandForAge } from "@/lib/content/signs";
import { REVIEW_NOTE } from "@/lib/content/types";
import { ageInMonths, formatDate } from "@/lib/dates";
import { ageText, callName } from "@/lib/crianca-profile";

export const metadata = { title: "Sinais de alerta" };

/*
 * Acessível mesmo sem criança cadastrada (requireFamily, não
 * requireActiveChild): muitas famílias chegam aqui ANTES de qualquer
 * avaliação. Nada do que é marcado é salvo.
 */
export default async function SignsPage() {
  const ctx = await requireFamily();
  const child = await getActiveChild(ctx);
  const now = new Date();
  const name = child ? callName(child) : null;
  const birth = child?.birthDate && child.birthDate.getTime() <= now.getTime() ? child.birthDate : null;
  const months = birth ? ageInMonths(birth, now) : null;
  const suggested = bandForAge(months);
  const ageNote = ageBandNote(months);
  const evaluating = child?.diagnosisStatus === "SUSPEITA" || child?.diagnosisStatus === "EM_AVALIACAO";
  const diagnosed = child?.diagnosisStatus === "DIAGNOSTICADO";

  let bandHint: string | null = null;
  if (suggested && name && birth) bandHint = `Mostrando a faixa de ${name} (${ageText(birth, now)}). Você pode ver as outras faixas.`;
  else if (child && name && !birth)
    bandHint = ctx.canEdit
      ? `Dica: cadastre a data de nascimento de ${name} na ficha para a faixa de idade aparecer sozinha.`
      : null;

  return (
    <>
      <div className="no-print">
        <PageHeader
          title="Sinais de alerta"
          emoji="🔍"
          subtitle="O que observar no desenvolvimento, por idade, para conversar com o pediatra."
        />
      </div>

      <div className="space-y-7">
        <div className="no-print space-y-3">
          <Notice title="Isto não é um teste">
            Cada criança se desenvolve no seu ritmo, e um sinal sozinho não quer dizer autismo. Esta lista ajuda você a
            observar e a explicar ao pediatra o que está vendo. Se algo preocupa você, converse com o pediatra mesmo que
            nenhum item combine.
          </Notice>

          {evaluating && name && (
            <Notice tone="pos" title="Próximos passos 💙">
              {name} está {child?.diagnosisStatus === "SUSPEITA" ? "com suspeita de autismo" : "em avaliação"}. Logo abaixo
              você encontra o caminho para a avaliação pelo SUS e pelo plano. Use a lista de sinais para levar à consulta.
            </Notice>
          )}

          {diagnosed && name && (
            <Notice>
              {name} já tem diagnóstico. Esta lista continua aqui como material educativo — pode ajudar com irmãos ou
              outras crianças. Para o caminho depois do diagnóstico, leia{" "}
              <Link href="/aprender/primeiros-passos-depois-do-diagnostico" className="link">
                Primeiros passos depois do diagnóstico
              </Link>
              .
            </Notice>
          )}

          {ageNote && <Notice tone="warn">{ageNote}</Notice>}
        </div>

        {evaluating && (
          <div className="no-print">
            <EvaluationSteps canEdit={ctx.canEdit} highlight />
          </div>
        )}

        <section aria-labelledby="lista-sinais" className="space-y-3">
          <h2 id="lista-sinais" className="no-print display text-xl font-bold">
            Lista de sinais
          </h2>
          <SignsChecklist
            key={child?.id ?? "sem-crianca"}
            defaultBand={suggested ?? "6-12m"}
            bandHint={bandHint}
            childName={child?.name ?? null}
            todayLabel={formatDate(now)}
          />
        </section>

        {!evaluating && (
          <div className="no-print">
            <EvaluationSteps canEdit={ctx.canEdit} />
          </div>
        )}

        <div className="no-print space-y-4">
          <HealthDisclaimer className="mx-1" />
          <SourcesList sources={SIGN_SOURCES} note={REVIEW_NOTE} />
        </div>
      </div>
    </>
  );
}
