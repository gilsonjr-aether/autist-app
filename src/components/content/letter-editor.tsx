"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/icons";

type CopyStatus = "idle" | "copied" | "error";

/** Copia texto: API moderna quando disponível, senão seleciona e usa o comando antigo. */
async function copyText(text: string, fallbackEl: HTMLTextAreaElement | null): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // cai no método antigo abaixo
  }
  if (!fallbackEl) return false;
  fallbackEl.focus();
  fallbackEl.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  }
}

/**
 * Modelo de documento editável: textarea grande + Copiar + Imprimir.
 * Na impressão, só o texto do documento aparece (o resto da tela é
 * escondido com `no-print`). O texto editado não é salvo no app.
 */
export function LetterEditor({ initialText }: { initialText: string }) {
  const [text, setText] = useState(initialText);
  const [status, setStatus] = useState<CopyStatus>("idle");
  const ref = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const changed = text !== initialText;

  useEffect(() => {
    if (status === "idle") return;
    const t = window.setTimeout(() => setStatus("idle"), 4000);
    return () => window.clearTimeout(t);
  }, [status]);

  async function onCopy() {
    const ok = await copyText(text, ref.current);
    setStatus(ok ? "copied" : "error");
  }

  function onRestore() {
    if (window.confirm("Voltar ao texto original? As mudanças que você fez serão perdidas.")) {
      setText(initialText);
      setStatus("idle");
    }
  }

  return (
    <>
      <div className="no-print space-y-3">
        <label htmlFor={id} className="!text-[0.9rem]">
          Texto do documento — toque para editar
        </label>
        <textarea
          id={id}
          ref={ref}
          className="input font-[inherit] !text-[16px] !leading-relaxed"
          rows={22}
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck
          aria-describedby={`${id}-hint`}
        />
        <p id={`${id}-hint`} className="text-[0.8rem] text-muted">
          Complete os espaços com __________. O texto editado não fica salvo no app: copie ou imprima quando terminar.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-lg" onClick={onCopy}>
            <Icon name={status === "copied" ? "check" : "file"} size={20} />
            {status === "copied" ? "Copiado!" : "Copiar"}
          </button>
          <button type="button" className="btn btn-lg btn-secondary" onClick={() => window.print()}>
            <Icon name="printer" size={20} /> Imprimir
          </button>
        </div>
        <p role="status" aria-live="polite" className="text-[0.85rem] min-h-[1.2em]">
          {status === "copied" && <span className="text-pos">Texto copiado. Agora é só colar no e-mail, no WhatsApp ou num editor de texto.</span>}
          {status === "error" && (
            <span className="text-neg">Não deu para copiar automaticamente. Toque e segure no texto, escolha “Selecionar tudo” e depois “Copiar”.</span>
          )}
        </p>
        {changed && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onRestore}>
            <Icon name="rewind" size={16} /> Voltar ao texto original
          </button>
        )}
      </div>

      {/* Só aparece na impressão / PDF */}
      <div className="print-only" aria-hidden="true">
        <div style={{ whiteSpace: "pre-wrap", fontSize: "12pt", lineHeight: 1.6, fontFamily: "Georgia, 'Times New Roman', serif" }}>
          {text}
        </div>
      </div>
    </>
  );
}
