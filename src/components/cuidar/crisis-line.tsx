/** Linha fixa de crise: sempre visível em Cuidar de mim, discreta e com toque direto. */
export function CrisisLine() {
  return (
    <div className="notice flex flex-wrap items-center gap-x-3 gap-y-2" role="note" aria-label="Ajuda em caso de crise">
      <p className="flex-1 min-w-[12rem] text-[0.9rem]">
        <span aria-hidden="true">🆘 </span>
        <strong>Em crise ou risco?</strong> Ligue 188 (CVV) ou 192 (SAMU).
      </p>
      <span className="flex gap-2">
        <a href="tel:188" className="btn btn-sm btn-secondary" aria-label="Ligar para o CVV, 188">
          Ligar 188
        </a>
        <a href="tel:192" className="btn btn-sm btn-secondary" aria-label="Ligar para o SAMU, 192">
          Ligar 192
        </a>
      </span>
    </div>
  );
}
