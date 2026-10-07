import Link from "next/link";
import { Icon } from "@/components/icons";
import { EVALUATION_LAW_NOTE, EVALUATION_STEPS } from "@/lib/content/signs";

function Steps({ items }: { items: readonly string[] }) {
  return (
    <ol className="space-y-3">
      {items.map((step, i) => (
        <li key={i} className="flex gap-3 text-[0.95rem] leading-snug">
          <span
            className="num shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-[0.85rem] font-bold"
            style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
            aria-hidden="true"
          >
            {i + 1}
          </span>
          <span className="pt-0.5">{step}</span>
        </li>
      ))}
    </ol>
  );
}

function ShortcutRow({ href, emoji, label }: { href: string; emoji: string; label: string }) {
  return (
    <Link href={href} className="row">
      <span className="avatar" aria-hidden="true">
        {emoji}
      </span>
      <span className="flex-1 min-w-0 leading-snug">{label}</span>
      <Icon name="chevronRight" size={16} stroke={2.2} className="chev" />
    </Link>
  );
}

/**
 * "Próximos passos para a avaliação": caminho pelo SUS e pelo plano de
 * saúde, o que levar à consulta e atalhos do app.
 */
export function EvaluationSteps({ canEdit, highlight = false }: { canEdit: boolean; highlight?: boolean }) {
  return (
    <section id="proximos-passos" aria-labelledby="proximos-passos-titulo" className="space-y-4 scroll-mt-4">
      <div>
        <h2 id="proximos-passos-titulo" className={highlight ? "display text-xl font-bold" : "section-title"}>
          Próximos passos para a avaliação
        </h2>
        {highlight && (
          <p className="text-[0.95rem] text-muted mt-1">
            Você não precisa ter certeza de nada para pedir avaliação. Contar ao médico o que você observa já é o primeiro
            passo.
          </p>
        )}
      </div>

      <div className="card p-4 space-y-3">
        <h3 className="font-semibold">🏥 Pelo SUS</h3>
        <Steps items={EVALUATION_STEPS.sus} />
      </div>

      <div className="card p-4 space-y-3">
        <h3 className="font-semibold">💳 Pelo plano de saúde</h3>
        <Steps items={EVALUATION_STEPS.plan} />
      </div>

      <div className="card p-4 space-y-3">
        <h3 className="font-semibold">🎒 Para a consulta</h3>
        <ul className="space-y-2.5">
          {EVALUATION_STEPS.consult.map((tip, i) => (
            <li key={i} className="flex gap-2.5 text-[0.95rem] leading-snug">
              <span aria-hidden="true" className="text-muted shrink-0">
                ✓
              </span>
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="text-[0.85rem] text-muted mx-1">{EVALUATION_LAW_NOTE}</p>

      <div className="list">
        {canEdit && <ShortcutRow href="/diario/novo" emoji="📝" label="Registrar no diário o que você observa" />}
        <ShortcutRow href="/saude/perguntas" emoji="❓" label="Anotar perguntas para a consulta" />
        {canEdit && <ShortcutRow href="/agenda/novo" emoji="🗓️" label="Marcar a consulta na agenda" />}
        <ShortcutRow href="/direitos/terapias-sus" emoji="🩺" label="Guia: avaliação e terapias pelo SUS" />
        <ShortcutRow href="/direitos/plano-de-saude" emoji="🏥" label="Guia: o que o plano de saúde precisa cobrir" />
      </div>
    </section>
  );
}
