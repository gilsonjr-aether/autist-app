"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BREATH_CYCLES, BREATH_PHASES, BREATH_TOTAL_SECONDS, breathStateAt, type BreathState } from "@/lib/selfcare";

/** Lê prefers-reduced-motion e acompanha mudanças. */
function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

type Running = Extract<BreathState, { done: false }>;

const SMALL = 0.55;
const BIG = 1;

/** Evita re-renderizar a cada 200 ms quando nada visível mudou. */
function sameMoment(a: BreathState | null, b: BreathState): boolean {
  if (!a) return false;
  if (a.done || b.done) return a.done === b.done;
  return a.cycle === b.cycle && a.phaseIndex === b.phaseIndex && a.remaining === b.remaining;
}

/**
 * Respiração guiada 4-4-6: o círculo cresce ao inspirar, para ao segurar e
 * diminui ao soltar o ar. 5 ciclos, sem som. Com "reduzir movimento"
 * ligado no aparelho, o círculo fica parado e a contagem guia.
 */
export function Breathing() {
  const reduced = usePrefersReducedMotion();
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [state, setState] = useState<BreathState | null>(null);

  useEffect(() => {
    if (startedAt === null) return;
    const tick = () => {
      const next = breathStateAt(Date.now() - startedAt);
      setState((prev) => (sameMoment(prev, next) ? prev : next));
      if (next.done) setStartedAt(null);
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [startedAt]);

  const running: Running | null = state && !state.done ? state : null;
  const finished = state?.done === true;
  const active = startedAt !== null;

  function start() {
    setState(null);
    setStartedAt(Date.now());
  }
  function stop() {
    setStartedAt(null);
    setState(null);
  }

  // Escala do círculo: cresce no inspirar, fica grande no segurar, diminui no expirar.
  let scale = SMALL;
  let transition = "transform 0.6s ease-out";
  if (running) {
    if (running.phase.key === "INSPIRE") {
      scale = BIG;
      transition = `transform ${running.phase.seconds}s ease-in-out`;
    } else if (running.phase.key === "SEGURE") {
      scale = BIG;
    } else {
      scale = SMALL;
      transition = `transform ${running.phase.seconds}s ease-in-out`;
    }
  }
  if (reduced) {
    scale = 0.8;
    transition = "none";
  }

  return (
    <div className="space-y-6">
      <div className="relative mx-auto flex items-center justify-center" style={{ width: 260, height: 260, maxWidth: "100%" }}>
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full"
          style={{
            background: "var(--accent-soft)",
            border: "3px solid var(--accent)",
            transform: `scale(${scale})`,
            transition,
          }}
        />
        <div className="relative text-center px-4" aria-hidden="true">
          {running ? (
            <>
              <div className="display text-[2rem] leading-tight">{running.phase.label}</div>
              <div className="num display text-[3rem] leading-none mt-1">{running.remaining}</div>
            </>
          ) : finished ? (
            <div className="display text-[1.6rem] leading-tight">Pronto 🌿</div>
          ) : (
            <div className="display text-[1.5rem] leading-tight">Vamos respirar juntas?</div>
          )}
        </div>
      </div>

      {/* Leitor de tela: anuncia só a troca de fase, não cada segundo. */}
      <p className="sr-only" aria-live="polite">
        {running
          ? `${running.phase.label}, ${running.phase.seconds} segundos. Ciclo ${running.cycle} de ${BREATH_CYCLES}.`
          : finished
            ? "Exercício concluído."
            : ""}
      </p>

      <div className="text-center min-h-[3.2rem]" aria-hidden="true">
        {running ? (
          <>
            <p className="text-[1.05rem]">{running.phase.hint}</p>
            <p className="text-[0.85rem] text-muted mt-1">
              Ciclo {running.cycle} de {BREATH_CYCLES}
            </p>
          </>
        ) : finished ? (
          <p className="text-[1.05rem]">Perceba como o corpo está agora. Se quiser, faça mais uma vez.</p>
        ) : (
          <p className="text-[0.95rem] text-muted">
            {BREATH_PHASES.map((p) => `${p.label.toLowerCase()} ${p.seconds}s`).join(", ")} — {BREATH_CYCLES} vezes, cerca
            de {Math.round(BREATH_TOTAL_SECONDS / 60)} minuto. Pode ser sentada, de olhos abertos ou fechados.
          </p>
        )}
      </div>

      <div className="space-y-2">
        {active ? (
          <button type="button" className="btn btn-secondary btn-lg w-full" onClick={stop}>
            Parar
          </button>
        ) : (
          <button type="button" className="btn btn-lg w-full" onClick={start}>
            {finished ? "Fazer de novo" : "Começar"}
          </button>
        )}
        {finished && (
          <Link href="/cuidar" className="btn btn-ghost w-full">
            Voltar para Cuidar de mim
          </Link>
        )}
      </div>
    </div>
  );
}
