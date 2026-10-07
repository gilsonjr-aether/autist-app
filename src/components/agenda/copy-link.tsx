"use client";

import { useEffect, useState } from "react";

/** Mostra um link longo e um botão grande para copiar. */
export function CopyLink({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(t);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("ok");
    } catch {
      // Navegadores antigos / sem permissão: copia via campo temporário
      try {
        const el = document.createElement("textarea");
        el.value = value;
        el.setAttribute("readonly", "");
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(el);
        setState(ok ? "ok" : "fail");
      } catch {
        setState("fail");
      }
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-[0.8rem] font-medium text-muted ml-0.5">{label}</p>
      <p
        className="font-mono text-[0.78rem] leading-snug break-all rounded-xl px-3 py-2.5 select-all"
        style={{ background: "var(--fill)" }}
      >
        {value}
      </p>
      <button type="button" onClick={copy} className="btn w-full">
        {state === "ok" ? "✓ Link copiado" : "Copiar link"}
      </button>
      <p role="status" aria-live="polite" className="text-[0.8rem] text-muted min-h-[1.1em]">
        {state === "fail" ? "Não deu para copiar sozinho. Toque e segure no link acima para copiar." : ""}
      </p>
    </div>
  );
}
