"use client";

import { useEffect, useRef } from "react";

/**
 * <details> que fecha sozinho ao tocar fora, ao apertar Esc e depois de
 * enviar um formulário de dentro (ex.: trocar a criança ativa).
 */
export function AutoCloseDetails({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const close = () => el.removeAttribute("open");
    const onDoc = (e: MouseEvent | TouchEvent) => {
      if (el.open && !el.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && el.open) close();
    };
    const onSubmit = () => setTimeout(close, 0);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("touchstart", onDoc, { passive: true });
    document.addEventListener("keydown", onKey);
    el.addEventListener("submit", onSubmit);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("touchstart", onDoc);
      document.removeEventListener("keydown", onKey);
      el.removeEventListener("submit", onSubmit);
    };
  }, []);
  return (
    <details ref={ref} className={className}>
      {children}
    </details>
  );
}
