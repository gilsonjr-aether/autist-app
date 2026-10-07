/**
 * Aviso de que o guia é informativo e não substitui a Defensoria Pública
 * nem um advogado — com a explicação do que é a Defensoria.
 */
export function LegalNotice({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  if (compact) {
    return (
      <p className={`text-[0.8rem] text-muted ${className}`}>
        Este guia é informativo e não substitui a orientação da Defensoria Pública ou de um advogado. A Defensoria
        Pública atende de graça quem não pode pagar advogado.
      </p>
    );
  }
  return (
    <div className={`notice ${className}`}>
      <p className="font-semibold mb-0.5">⚖️ Este guia é informativo</p>
      <p>
        Ele ajuda você a entender e organizar os pedidos, mas não substitui a orientação da Defensoria Pública ou de um
        advogado. A <strong>Defensoria Pública</strong> atende de graça quem não pode pagar advogado: procure a do seu
        estado para casos contra a escola, o plano de saúde, o município ou o estado, e a Defensoria Pública da União (DPU)
        para casos contra órgãos federais, como o INSS.
      </p>
    </div>
  );
}
