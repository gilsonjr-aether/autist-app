/*
 * Gráficos simples só com CSS (sem biblioteca), para /padroes.
 * Uma série por gráfico, uma cor (accent), barras finas com ponta
 * arredondada presas na linha de base, rótulo direto só no maior valor,
 * dica (title) em cada barra e uma tabela para leitores de tela.
 */

export type Column = { key: string; label: string; value: number; title?: string };

/** Colunas verticais (crises por semana, sono por noite, humor por dia…). */
export function ColumnChart({
  data,
  caption,
  height = 120,
  maxValue,
  formatValue = (v) => String(v),
  valueHeader = "Valor",
}: {
  data: Column[];
  caption: string;
  height?: number;
  maxValue?: number;
  formatValue?: (v: number) => string;
  valueHeader?: string;
}) {
  const max = Math.max(maxValue ?? 0, ...data.map((d) => d.value), 1);
  const peak = data.reduce((best, d, i) => (d.value > (data[best]?.value ?? -1) ? i : best), 0);
  const step = data.length <= 10 ? 1 : Math.ceil(data.length / 7);
  const showLabel = (i: number) => step === 1 || i % step === 0 || i === data.length - 1;
  const dense = data.length > 31;

  return (
    <figure>
      <div aria-hidden="true">
        {/* paddingTop reserva espaço para o rótulo do maior valor, sem encolher a barra */}
        <div className="flex items-end" style={{ height: height + 16, paddingTop: 16, gap: dense ? 1 : 2 }}>
          {data.map((d, i) => {
            const pct = (d.value / max) * 100;
            return (
              <div
                key={d.key}
                className="relative flex-1 min-w-0 h-full flex items-end justify-center"
                title={d.title ?? `${d.label}: ${formatValue(d.value)}`}
              >
                {i === peak && d.value > 0 && !dense && (
                  <span
                    className="absolute inset-x-0 text-center num text-[0.7rem] font-semibold text-muted whitespace-nowrap"
                    style={{ bottom: `calc(${pct}% + 2px)` }}
                  >
                    {formatValue(d.value)}
                  </span>
                )}
                <div
                  className="w-full"
                  style={{
                    height: d.value > 0 ? `max(${pct}%, 3px)` : 2,
                    maxWidth: 28,
                    background: d.value > 0 ? "var(--accent)" : "var(--fill-strong)",
                    borderRadius: dense ? "2px 2px 0 0" : "4px 4px 0 0",
                  }}
                />
              </div>
            );
          })}
        </div>
        <div className="h-px" style={{ background: "var(--separator)" }} />
        <div className="flex mt-1" style={{ gap: dense ? 1 : 2 }}>
          {data.map((d, i) => (
            <div key={d.key} className="flex-1 min-w-0 text-center text-[0.68rem] text-muted num overflow-visible whitespace-nowrap">
              {showLabel(i) ? d.label : ""}
            </div>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Período</th>
            <th scope="col">{valueHeader}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}>
              <th scope="row">{d.title ?? d.label}</th>
              <td>{formatValue(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export type BarItem = { key: string; label: string; emoji?: string; value: number; detail?: string };

/** Barras horizontais com rótulo (gatilhos, o que ajudou, locais, período do dia). */
export function BarList({ items, caption, max: maxItems = 6 }: { items: BarItem[]; caption: string; max?: number }) {
  const shown = items.slice(0, maxItems);
  const max = Math.max(1, ...shown.map((i) => i.value));
  return (
    <figure>
      <figcaption className="sr-only">{caption}</figcaption>
      <ul className="space-y-3">
        {shown.map((it) => (
          <li key={it.key}>
            <div className="flex items-baseline justify-between gap-3 mb-1">
              <span className="text-[0.9rem] min-w-0 truncate">
                {it.emoji && (
                  <span className="mr-1.5" aria-hidden="true">
                    {it.emoji}
                  </span>
                )}
                {it.label}
              </span>
              <span className="num text-[0.82rem] text-muted shrink-0">
                {it.value}
                {it.detail && ` · ${it.detail}`}
              </span>
            </div>
            <div className="bar-track" style={{ height: 8 }} aria-hidden="true">
              <div className="bar-fill" style={{ width: `${it.value > 0 ? Math.max(3, (it.value / max) * 100) : 0}%` }} />
            </div>
          </li>
        ))}
      </ul>
      {items.length > maxItems && (
        <p className="text-[0.78rem] text-muted mt-2">
          E mais {items.length - maxItems} {items.length - maxItems === 1 ? "item" : "itens"} com menos registros.
        </p>
      )}
    </figure>
  );
}
