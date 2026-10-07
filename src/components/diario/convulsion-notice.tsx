import { Notice } from "@/components/ui";

/**
 * Aviso para crise convulsiva. Não orienta tratamento: só lembra de buscar
 * atendimento e de seguir o plano que a equipe de saúde já deu.
 */
export function ConvulsionNotice({ compact = false }: { compact?: boolean }) {
  return (
    <Notice tone="danger" title="Crise convulsiva pede atenção médica">
      {compact ? (
        <p>Se acontecer de novo, procure atendimento. Em emergência, ligue 192 (SAMU). Conte este registro ao médico da criança.</p>
      ) : (
        <>
          <p>
            Se está acontecendo agora, se durou mais de 5 minutos, se é a primeira vez ou se a criança não voltou ao normal,
            ligue <strong>192 (SAMU)</strong> ou vá ao pronto-socorro.
          </p>
          <p className="mt-1">Se a equipe já deu um plano para convulsões, siga o plano. E avise o médico que acompanha a criança.</p>
        </>
      )}
      <a href="tel:192" className="btn btn-sm btn-danger mt-2">
        Ligar 192
      </a>
    </Notice>
  );
}
