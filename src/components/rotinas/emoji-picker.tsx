"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EMOJI_CATEGORIES, emojiLabel, isRoutineEmoji, searchEmojis, type RoutineEmoji } from "@/lib/routine-emojis";
import { Icon } from "@/components/icons";

/**
 * Seletor de emoji em janela (dialog nativo, acessível por teclado).
 * Fica fora do <form> (portal) para que Enter na busca não envie o formulário.
 */
export function EmojiPickerDialog({
  open,
  title,
  current,
  onPick,
  onClose,
}: {
  open: boolean;
  title: string;
  current?: string;
  onPick: (emoji: string) => void;
  onClose: () => void;
}) {
  if (!open || typeof document === "undefined") return null;
  return createPortal(<PickerDialog title={title} current={current} onPick={onPick} onClose={onClose} />, document.body);
}

function startCategory(current?: string): string {
  if (!current) return EMOJI_CATEGORIES[0].key;
  return EMOJI_CATEGORIES.find((c) => c.items.some((i) => i.emoji === current))?.key ?? EMOJI_CATEGORIES[0].key;
}

function PickerDialog({
  title,
  current,
  onPick,
  onClose,
}: {
  title: string;
  current?: string;
  onPick: (emoji: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState(() => startCategory(current));
  const [query, setQuery] = useState("");
  const [custom, setCustom] = useState("");
  const [customError, setCustomError] = useState<string | null>(null);
  const titleId = useId();
  const customId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (!d.open) d.showModal();
    // No celular, abrir o teclado logo de cara cobre os emojis: só foca a busca em telas grandes.
    if (window.matchMedia("(min-width: 768px)").matches) searchRef.current?.focus();
    return () => {
      if (d.open) d.close();
    };
  }, []);

  const searching = query.trim().length > 0;
  const items: readonly RoutineEmoji[] = searching
    ? searchEmojis(query)
    : (EMOJI_CATEGORIES.find((c) => c.key === category)?.items ?? EMOJI_CATEGORIES[0].items);

  const pick = (emoji: string) => {
    onPick(emoji);
    onClose();
  };

  const applyCustom = () => {
    const v = custom.trim();
    if (!isRoutineEmoji(v)) {
      setCustomError("Cole ou digite só um emoji (sem letras).");
      return;
    }
    pick(v);
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // toque fora do conteúdo (no fundo escurecido) fecha
        if (e.target === e.currentTarget) onClose();
      }}
      className="card p-0 m-auto w-[min(calc(100vw-1.5rem),34rem)] max-h-[88dvh] overflow-hidden backdrop:bg-black/40"
      style={{ color: "var(--text)" }}
    >
      <div className="flex flex-col max-h-[88dvh]">
        <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2">
          <h2 id={titleId} className="font-semibold text-[1.05rem]">
            {title}
          </h2>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Fechar">
            <Icon name="close" size={20} stroke={2} />
          </button>
        </div>

        <div className="px-4 pb-2">
          <label htmlFor={`${titleId}-busca`} className="sr-only">
            Buscar emoji
          </label>
          <input
            ref={searchRef}
            id={`${titleId}-busca`}
            type="search"
            className="input"
            placeholder="Buscar: banho, escola, carro…"
            value={query}
            autoComplete="off"
            enterKeyHint="search"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (searching && items.length === 1) pick(items[0].emoji);
              }
            }}
          />
        </div>

        {!searching && (
          <div className="px-4 pb-2 flex gap-1.5 overflow-x-auto" role="group" aria-label="Categorias">
            {EMOJI_CATEGORIES.map((c) => {
              const active = c.key === category;
              return (
                <button
                  key={c.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(c.key)}
                  className="shrink-0 inline-flex items-center gap-1.5 h-10 px-3 rounded-full text-[0.85rem] font-medium"
                  style={{
                    background: active ? "var(--accent-soft)" : "var(--fill)",
                    color: active ? "var(--accent)" : "var(--text)",
                    border: `2px solid ${active ? "var(--accent)" : "transparent"}`,
                  }}
                >
                  <span aria-hidden="true">{c.icon}</span>
                  {c.label}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-2">
          {items.length === 0 ? (
            <p className="text-muted text-[0.9rem] text-center py-6">
              Nada encontrado com “{query.trim()}”. Tente outra palavra ou cole um emoji abaixo.
            </p>
          ) : (
            <div className="grid grid-cols-6 sm:grid-cols-8 gap-1" role="group" aria-label={searching ? "Resultados" : "Emojis"}>
              {items.map((e) => {
                const selected = e.emoji === current;
                return (
                  <button
                    key={e.emoji}
                    type="button"
                    onClick={() => pick(e.emoji)}
                    aria-label={e.label}
                    aria-pressed={selected}
                    title={e.label}
                    className="aspect-square min-h-12 rounded-xl flex items-center justify-center text-[1.9rem] leading-none"
                    style={{
                      background: selected ? "var(--accent-soft)" : "transparent",
                      outline: selected ? "2px solid var(--accent)" : undefined,
                    }}
                  >
                    {e.emoji}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-4 pt-2 pb-4" style={{ borderTop: "1px solid var(--separator)" }}>
          <label htmlFor={customId}>Não achou? Cole ou digite um emoji do teclado</label>
          <div className="flex gap-2">
            <input
              id={customId}
              className="input text-center text-xl"
              style={{ maxWidth: "6rem" }}
              value={custom}
              maxLength={20}
              autoComplete="off"
              aria-describedby={customError ? `${customId}-erro` : undefined}
              aria-invalid={customError ? true : undefined}
              onChange={(e) => {
                setCustom(e.target.value);
                setCustomError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyCustom();
                }
              }}
            />
            <button type="button" className="btn btn-secondary" onClick={applyCustom} disabled={!custom.trim()}>
              Usar
            </button>
          </div>
          {customError && (
            <p id={`${customId}-erro`} role="alert" className="text-neg text-[0.85rem] mt-1">
              {customError}
            </p>
          )}
        </div>
      </div>
    </dialog>
  );
}

/** Nome acessível de um emoji (curado ou não). */
export function emojiName(emoji: string): string {
  return emojiLabel(emoji) ?? "emoji escolhido";
}
