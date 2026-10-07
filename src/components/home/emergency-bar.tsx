import { EMERGENCY_NUMBERS } from "@/lib/home-logic";

/**
 * Rodapé discreto com os telefones de emergência. Fica grudado no pé da tela
 * enquanto a página rola: no celular logo acima da barra de abas (≈58px +
 * área segura), no computador a 1rem do fim da janela.
 */
export function EmergencyBar() {
  return (
    <nav
      aria-label="Telefones de emergência"
      className="no-print sticky z-30 bottom-[calc(60px_+_env(safe-area-inset-bottom))] md:bottom-4 flex justify-center pointer-events-none"
    >
      <div
        className="pointer-events-auto flex flex-wrap items-center justify-center gap-x-0.5 px-3 rounded-full text-[0.8rem]"
        style={{
          background: "var(--bar)",
          backdropFilter: "saturate(180%) blur(20px)",
          WebkitBackdropFilter: "saturate(180%) blur(20px)",
          border: "1px solid var(--border)",
          boxShadow: "var(--shadow)",
        }}
      >
        <span className="text-muted pr-1">
          <span aria-hidden="true">🚑</span>
          <span className="hidden min-[400px]:inline"> Emergência:</span>
        </span>
        {EMERGENCY_NUMBERS.map((n, i) => (
          <span key={n.number} className="inline-flex items-center">
            {i > 0 && (
              <span className="text-muted" aria-hidden="true">
                ·
              </span>
            )}
            <a
              href={`tel:${n.number}`}
              className="inline-flex items-center min-h-[40px] px-1.5 font-semibold text-accent num"
              aria-label={`Ligar para ${n.number}, ${n.spoken}`}
            >
              {n.number} {n.name}
            </a>
          </span>
        ))}
      </div>
    </nav>
  );
}
