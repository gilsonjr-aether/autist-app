import Link from "next/link";
import { Notice } from "@/components/ui";
import { savedMessage } from "@/lib/diary";
import { docsAlertText, questionsText } from "@/lib/home-logic";

/** Confirmação discreta do humor rápido (?salvo=<id>). */
export function SavedNotice({ saved }: { saved: { id: string; type: string } }) {
  return (
    <div role="status">
      <Notice tone="pos" className="toast">
        <p>{savedMessage(saved.type)}</p>
        <Link href={`/diario/${saved.id}`} className="link text-[0.85rem]">
          Ver no diário
        </Link>
      </Notice>
    </div>
  );
}

function lowerFirst(s: string): string {
  return s ? s.charAt(0).toLocaleLowerCase("pt-BR") + s.slice(1) : s;
}

/** Linha de aviso que é toda tocável (alvo grande). */
function AlertLink({
  href,
  tone,
  title,
  children,
  cta,
}: {
  href: string;
  tone?: "info" | "warn" | "pos";
  title: string;
  children?: React.ReactNode;
  cta: string;
}) {
  return (
    <Link href={href} className="block rounded-[14px] active:scale-[0.99] transition-transform">
      <Notice tone={tone} title={title}>
        {children && <p>{children}</p>}
        <span className="text-accent font-medium text-[0.88rem]">{cta} ›</span>
      </Notice>
    </Link>
  );
}

/**
 * Avisos do dia: documentos vencidos ou vencendo, perguntas anotadas para a
 * consulta e um convite gentil para o check-in de quem cuida.
 */
export function HomeAlerts({
  docs,
  pendingQuestions,
  showCheckin,
}: {
  docs: { expired: number; soon: number; first: { title: string; label: string } } | null;
  pendingQuestions: number;
  showCheckin: boolean;
}) {
  if (!docs && pendingQuestions === 0 && !showCheckin) return null;
  return (
    <section aria-labelledby="avisos-title" className="space-y-2">
      <h2 id="avisos-title" className="section-title">
        Avisos
      </h2>
      {docs && (
        <AlertLink href="/saude/documentos" tone="warn" title={`📄 ${docsAlertText(docs.expired, docs.soon)}`} cta="Ver documentos">
          {docs.first.title}: {lowerFirst(docs.first.label)}.
        </AlertLink>
      )}
      {pendingQuestions > 0 && (
        <AlertLink href="/saude/perguntas" title={`❓ ${questionsText(pendingQuestions)}`} cta="Ver perguntas" />
      )}
      {showCheckin && (
        <AlertLink href="/cuidar" tone="pos" title="💙 E você, como está?" cta="Fazer meu check-in">
          Leva um minuto e fica só com você: ninguém da família vê.
        </AlertLink>
      )}
    </section>
  );
}
