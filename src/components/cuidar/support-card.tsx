/*
 * Cartão gentil quando a semana foi pesada (needsSupport). Não rotula nem
 * diagnostica: só lembra que existe apoio e mostra por onde começar.
 */

const RESOURCES: { emoji: string; title: string; text: React.ReactNode; actions?: React.ReactNode }[] = [
  {
    emoji: "📞",
    title: "CVV — 188",
    text: "Conversa sigilosa e gratuita, 24 horas, todos os dias. Também dá para conversar por chat no site cvv.org.br.",
    actions: (
      <>
        <a href="tel:188" className="btn btn-sm">
          Ligar 188
        </a>
        <a href="https://cvv.org.br" target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-secondary">
          Abrir cvv.org.br
        </a>
      </>
    ),
  },
  {
    emoji: "🏥",
    title: "CAPS e UBS da sua cidade",
    text: "O SUS tem cuidado em saúde mental para quem cuida, sem custo. Comece pela UBS mais perto de casa: lá orientam sobre o CAPS.",
  },
  {
    emoji: "🤝",
    title: "Grupos de apoio de mães",
    text: "Associações de autismo e grupos de mães atípicas costumam ter rodas de conversa, presenciais ou on-line. Ouvir quem vive o mesmo alivia.",
  },
  {
    emoji: "💬",
    title: "Conversar com alguém da sua rede",
    text: "Uma amiga, uma irmã, a avó. Dá para mandar uma mensagem pronta pedindo ajuda, aqui mesmo.",
    actions: (
      <a href="#pedir-ajuda" className="btn btn-sm btn-secondary">
        Pedir ajuda agora
      </a>
    ),
  },
];

export function SupportCard() {
  return (
    <section
      aria-labelledby="apoio-titulo"
      className="rounded-[var(--radius)] p-4 space-y-4"
      style={{ background: "var(--accent-soft)" }}
    >
      <div className="space-y-1">
        <h2 id="apoio-titulo" className="display text-[1.15rem] leading-snug">
          <span aria-hidden="true">💙 </span>
          Você tem carregado muito. Não precisa dar conta de tudo sozinha.
        </h2>
        <p className="text-[0.9rem] text-muted">
          Seus check-ins mostram dias pesados nesta semana. Cuidar de você também é cuidar da sua família.
        </p>
      </div>
      <ul className="space-y-3">
        {RESOURCES.map((r) => (
          <li key={r.title} className="card p-3.5 flex gap-3">
            <span className="text-2xl leading-none mt-0.5" aria-hidden="true">
              {r.emoji}
            </span>
            <div className="min-w-0 flex-1 space-y-2">
              <div>
                <p className="font-semibold">{r.title}</p>
                <p className="text-[0.88rem] text-muted">{r.text}</p>
              </div>
              {r.actions && <div className="flex flex-wrap gap-2">{r.actions}</div>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
