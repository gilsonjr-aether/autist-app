import { EMERGENCY_NUMBERS } from "@/lib/home-logic";

/**
 * Rodapé discreto com os telefones de emergência, no fim da tela inicial.
 * Fica parado no lugar dele (não gruda no pé da tela): assim nunca passa por
 * cima de "✅ Dada" ou "Abrir" durante a rolagem e um toque não liga para o
 * 192 sem querer. O espaço da barra de abas já é reservado por .app-main.
 */
export function EmergencyBar() {
  return (
    <nav
      aria-label="Telefones de emergência"
      className="no-print flex justify-center"
    >
      <div
        className="flex flex-wrap items-center justify-center gap-x-0.5 px-3 rounded-full text-[0.8rem]"
        style={{ background: "var(--card)", border: "1px solid var(--border)" }}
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
