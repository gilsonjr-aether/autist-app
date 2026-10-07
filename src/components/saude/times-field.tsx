"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { MAX_TIMES } from "@/lib/medications";

/**
 * Lista de horários da receita (input type="time" name="times[]").
 * Dá para adicionar e remover. Sem nenhum horário = "sem horário fixo".
 */
export function TimesField({ initial, startWithEmptyRow = false }: { initial: string[]; startWithEmptyRow?: boolean }) {
  const nextId = useRef(0);
  const make = (value: string) => ({ id: nextId.current++, value });
  const [rows, setRows] = useState(() =>
    initial.length ? initial.map(make) : startWithEmptyRow ? [make("")] : []
  );
  const listRef = useRef<HTMLDivElement>(null);

  function add() {
    if (rows.length >= MAX_TIMES) return;
    setRows((r) => [...r, make("")]);
    // foca o novo campo depois de renderizar
    requestAnimationFrame(() => {
      const inputs = listRef.current?.querySelectorAll<HTMLInputElement>("input[type=time]");
      inputs?.[inputs.length - 1]?.focus();
    });
  }

  function remove(id: number) {
    setRows((r) => r.filter((x) => x.id !== id));
  }

  return (
    <fieldset>
      <legend className="block text-[0.8rem] font-medium text-muted mb-1.5 ml-0.5">Horários</legend>
      <div ref={listRef} className="space-y-2">
        {rows.length === 0 && (
          <p className="text-[0.9rem] text-muted px-1">Sem horário fixo (só quando a receita disser “se necessário”).</p>
        )}
        {rows.map((row, i) => (
          <div key={row.id} className="flex items-center gap-2">
            <label htmlFor={`time-${row.id}`} className="sr-only">
              Horário {i + 1}
            </label>
            <input
              id={`time-${row.id}`}
              name="times[]"
              type="time"
              className="input flex-1"
              defaultValue={row.value}
            />
            <button
              type="button"
              className="btn btn-ghost btn-icon shrink-0"
              onClick={() => remove(row.id)}
              aria-label={`Remover horário ${i + 1}`}
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        ))}
      </div>
      {rows.length < MAX_TIMES && (
        <button type="button" className="btn btn-sm btn-tinted mt-2" onClick={add}>
          <Icon name="plus" size={16} stroke={2.2} /> Adicionar horário
        </button>
      )}
      <p className="text-[0.78rem] text-muted mt-1.5 ml-0.5">
        Use exatamente os horários da receita. Cada horário vira uma linha para marcar como dada no painel de Saúde. Campos
        de horário vazios são ignorados.
      </p>
    </fieldset>
  );
}
