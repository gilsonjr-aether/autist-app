"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { recordRoutineRun } from "@/actions/rotinas";
import {
  FIRST_THEN_LABELS,
  formatRemaining,
  nextPendingIndex,
  speechText,
  stepCountLabel,
  timerFraction,
  type RoutineKind,
} from "@/lib/routines";
import { emojiLabel } from "@/lib/routine-emojis";

/*
 * Modo criança: tela cheia, grande e calma. Sem sons automáticos, sem
 * animação brusca (respeita "reduzir movimento"). Quem só visualiza a
 * família usa normalmente, mas a conclusão não é gravada.
 */

export type KidStep = { id: string; emoji: string; text: string; minutes: number | null };

type Props = {
  routineId: string;
  title: string;
  emoji: string;
  kind: RoutineKind;
  steps: KidStep[];
  childName: string;
  canRecord: boolean;
  exitHref: string;
};

const KID_CSS = `
@keyframes kid-fade-in { from { opacity: 0; transform: scale(0.985); } to { opacity: 1; transform: none; } }
.kid-fade-in { animation: kid-fade-in 0.6s ease-out both; }
.kid-step-in { animation: kid-fade-in 0.3s ease-out both; }
.kid-big-emoji { font-size: clamp(5rem, 30vw, 10rem); line-height: 1; }
.kid-big-text { font-size: clamp(1.5rem, 6.5vw, 2.5rem); line-height: 1.2; font-weight: 700; letter-spacing: -0.01em; }
.kid-done-btn { min-height: 76px !important; font-size: 1.55rem !important; border-radius: 22px !important; }
.kid-timer-ring { transition: stroke-dashoffset 0.5s linear; }
@media (prefers-reduced-motion: reduce) {
  .kid-fade-in, .kid-step-in { animation: none !important; }
  .kid-timer-ring { transition: none !important; }
}
`;

export function KidPlayer(props: Props) {
  useWakeLock();
  let body: React.ReactNode;
  if (props.steps.length === 0) {
    body = (
      <div className="flex-1 flex flex-col items-center justify-center text-center gap-4">
        <span className="kid-big-emoji" aria-hidden="true">
          {props.emoji}
        </span>
        <p className="text-xl">Esta rotina ainda não tem passos.</p>
        <Link href={props.exitHref} className="btn btn-lg">
          Voltar
        </Link>
      </div>
    );
  } else if (props.kind === "HISTORIA") {
    body = <StoryPlayer {...props} />;
  } else if (props.kind === "PRIMEIRO_DEPOIS") {
    body = <FirstThenPlayer {...props} />;
  } else {
    body = <StepsPlayer {...props} />;
  }
  return (
    <>
      <style>{KID_CSS}</style>
      <div
        className="flex-1 flex flex-col w-full max-w-xl mx-auto px-4 gap-4"
        style={{
          paddingTop: "max(0.75rem, env(safe-area-inset-top))",
          paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
        }}
      >
        {body}
      </div>
    </>
  );
}

// ───────────────────────── Peças comuns ─────────────────────────

function TopBar({ exitHref, emoji, title, right }: { exitHref: string; emoji: string; title: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 min-h-11">
      <Link href={exitHref} className="btn btn-ghost btn-sm shrink-0" aria-label="Sair do modo criança e voltar para as rotinas">
        ‹ Sair
      </Link>
      <h1 className="flex-1 min-w-0 text-center font-semibold text-[1rem] truncate text-muted">
        <span aria-hidden="true">{emoji} </span>
        {title}
      </h1>
      <div className="shrink-0 min-w-[4.5rem] text-right text-[0.9rem] text-muted num">{right}</div>
    </div>
  );
}

/** Lê em voz alta (Web Speech API, pt-BR) quando o aparelho oferece. */
function useSpeech() {
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    const ok = typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
    setSupported(ok);
    if (!ok) return;
    // Alguns navegadores só carregam as vozes depois do primeiro pedido.
    window.speechSynthesis.getVoices();
    return () => window.speechSynthesis.cancel();
  }, []);

  const stop = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  const speak = useCallback((text: string) => {
    if (!text || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "pt-BR";
    u.rate = 0.9;
    const voices = synth.getVoices();
    const voice =
      voices.find((v) => v.lang.toLowerCase().replace("_", "-") === "pt-br") ??
      voices.find((v) => v.lang.toLowerCase().startsWith("pt"));
    if (voice) u.voice = voice;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    synth.speak(u);
  }, []);

  return { supported, speaking, speak, stop };
}

function ListenButton({ speech, text, className = "" }: { speech: ReturnType<typeof useSpeech>; text: string; className?: string }) {
  if (!speech.supported) return null;
  return (
    <button
      type="button"
      className={`btn btn-tinted btn-lg ${className}`}
      onClick={() => (speech.speaking ? speech.stop() : speech.speak(text))}
      aria-label={speech.speaking ? "Parar a leitura" : "Ouvir em voz alta"}
    >
      <span aria-hidden="true">{speech.speaking ? "⏹" : "🔊"}</span> {speech.speaking ? "Parar" : "Ouvir"}
    </button>
  );
}

type RecordStatus = "idle" | "saving" | "saved" | "skipped" | "error";

/** Grava a conclusão uma única vez por rodada (quem só visualiza: não grava). */
function useRecordRun(routineId: string, canRecord: boolean) {
  const [status, setStatus] = useState<RecordStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const sent = useRef(false);

  const record = useCallback(
    (stepsDone: number) => {
      if (sent.current) return;
      sent.current = true;
      if (!canRecord) {
        setStatus("skipped");
        return;
      }
      setStatus("saving");
      recordRoutineRun({ routineId, stepsDone })
        .then((r) => {
          if (r.saved) setStatus("saved");
          else if (r.error) {
            setError(r.error);
            setStatus("error");
          } else setStatus("skipped");
        })
        .catch(() => {
          setError("Não deu para guardar agora (sem internet?). A rotina foi feita do mesmo jeito.");
          setStatus("error");
        });
    },
    [routineId, canRecord]
  );

  const reset = useCallback(() => {
    sent.current = false;
    setStatus("idle");
    setError(null);
  }, []);

  return { status, error, record, reset };
}

function RecordLine({ status, error }: { status: RecordStatus; error: string | null }) {
  const text =
    status === "saving"
      ? "Guardando…"
      : status === "saved"
        ? "✓ Guardado no histórico da rotina."
        : status === "skipped"
          ? "Você está com acesso de leitura: esta conclusão não fica guardada."
          : status === "error"
            ? error
            : null;
  return (
    <p className="text-[0.85rem] text-muted text-center min-h-5" role="status">
      {text}
    </p>
  );
}

/** Mantém a tela acesa enquanto a criança usa a rotina (quando o aparelho permite). */
function useWakeLock() {
  useEffect(() => {
    type Sentinel = { release: () => Promise<void> };
    const nav = navigator as unknown as { wakeLock?: { request: (type: "screen") => Promise<Sentinel> } };
    if (!nav.wakeLock) return;
    let sentinel: Sentinel | null = null;
    let cancelled = false;
    const acquire = () => {
      if (document.visibilityState !== "visible" || !nav.wakeLock) return;
      nav.wakeLock
        .request("screen")
        .then((s) => {
          if (cancelled) void s.release().catch(() => undefined);
          else sentinel = s;
        })
        .catch(() => undefined);
    };
    acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", acquire);
      if (sentinel) void sentinel.release().catch(() => undefined);
    };
  }, []);
}

function Celebration({
  emoji,
  heading,
  message,
  againLabel,
  onAgain,
  exitHref,
  record,
}: {
  emoji: string;
  heading: string;
  message: string;
  againLabel: string;
  onAgain: () => void;
  exitHref: string;
  record: { status: RecordStatus; error: string | null };
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 kid-fade-in">
      <div className="kid-card w-full px-6 py-10 flex flex-col items-center gap-4" style={{ borderColor: "var(--pos)" }}>
        <span className="kid-big-emoji" aria-hidden="true">
          {emoji}
        </span>
        <h2 ref={ref} tabIndex={-1} className="kid-big-text outline-none">
          {heading}
        </h2>
        <p className="text-xl text-muted">{message}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 w-full">
        <button type="button" className="btn btn-secondary btn-lg" onClick={onAgain}>
          ↺ {againLabel}
        </button>
        <Link href={exitHref} className="btn btn-lg">
          Sair
        </Link>
      </div>
      <RecordLine {...record} />
    </div>
  );
}

// ───────────────────────── Temporizador ─────────────────────────

/** Círculo que esvazia com o tempo do passo. Começa sozinho; sem som. */
function StepTimer({ minutes }: { minutes: number }) {
  const [running, setRunning] = useState(true);
  const [elapsedBefore, setElapsedBefore] = useState(0);
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());
  // Mesmo valor inicial de startedAt: o primeiro desenho é igual no servidor e no aparelho.
  const [now, setNow] = useState<number>(startedAt);

  const elapsed = elapsedBefore + (running ? now - startedAt : 0);
  const total = minutes * 60_000;
  const fraction = timerFraction(elapsed, minutes);
  const finished = fraction >= 1;

  useEffect(() => {
    if (!running || finished) return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [running, finished]);

  const toggle = () => {
    const t = Date.now();
    if (running) {
      setElapsedBefore((e) => e + (t - startedAt));
      setRunning(false);
    } else {
      setStartedAt(t);
      setNow(t);
      setRunning(true);
    }
  };

  const restart = () => {
    const t = Date.now();
    setElapsedBefore(0);
    setStartedAt(t);
    setNow(t);
    setRunning(true);
  };

  const R = 44;
  const C = 2 * Math.PI * R;
  const remaining = Math.max(0, total - elapsed);
  const minutesLeft = Math.ceil(remaining / 60_000);

  return (
    <div className="flex items-center justify-center gap-4">
      <div className="relative w-24 h-24 shrink-0">
        <svg viewBox="0 0 100 100" className="w-24 h-24 -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r={R} fill="none" stroke="var(--fill-strong)" strokeWidth="10" />
          <circle
            className="kid-timer-ring"
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke={finished ? "var(--muted)" : "var(--accent)"}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * fraction}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center num text-[0.95rem] font-semibold" aria-hidden="true">
          {finished ? "✓" : formatRemaining(remaining)}
        </span>
      </div>
      <div className="flex flex-col gap-2">
        <p className="sr-only" aria-live="polite">
          {finished ? "O tempo acabou." : `Faltam ${minutesLeft} ${minutesLeft === 1 ? "minuto" : "minutos"}.`}
        </p>
        {finished ? (
          <p className="text-[1rem] font-semibold">O tempo acabou</p>
        ) : (
          <button type="button" className="btn btn-secondary btn-sm" onClick={toggle}>
            {running ? "⏸ Pausar" : "▶ Continuar"}
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={restart}>
          ↺ Recomeçar
        </button>
      </div>
    </div>
  );
}

// ───────────────────────── Rotina passo a passo ─────────────────────────

function StepsPlayer({ routineId, title, emoji, steps, childName, canRecord, exitHref, kind }: Props) {
  const [done, setDone] = useState<boolean[]>(() => steps.map(() => false));
  const [current, setCurrent] = useState(0);
  const [finished, setFinished] = useState(false);
  const speech = useSpeech();
  const stopSpeech = speech.stop;
  const run = useRecordRun(routineId, canRecord);
  const stripRef = useRef<HTMLOListElement>(null);
  const doneCount = done.filter(Boolean).length;
  const step = steps[current];

  useEffect(() => {
    stopSpeech();
    const el = stripRef.current?.querySelector<HTMLElement>(`[data-index="${current}"]`);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollIntoView({ block: "nearest", inline: "center", behavior: reduce ? "auto" : "smooth" });
  }, [current, stopSpeech]);

  const markDone = () => {
    const next = done.map((d, i) => (i === current ? true : d));
    setDone(next);
    const n = nextPendingIndex(next, current);
    if (n === -1) {
      speech.stop();
      setFinished(true);
      run.record(steps.length);
    } else {
      setCurrent(n);
    }
  };

  const goTo = (i: number) => {
    // Voltar num passo já feito desmarca, para fazer de novo.
    setDone((d) => d.map((v, k) => (k === i ? false : v)));
    setCurrent(i);
  };

  const restart = () => {
    setDone(steps.map(() => false));
    setCurrent(0);
    setFinished(false);
    run.reset();
  };

  if (finished) {
    return (
      <>
        <TopBar exitHref={exitHref} emoji={emoji} title={title} />
        <Celebration
          emoji="🌟"
          heading="Tudo pronto!"
          message={`Muito bem, ${childName}!`}
          againLabel="Fazer de novo"
          onAgain={restart}
          exitHref={exitHref}
          record={run}
        />
      </>
    );
  }

  return (
    <>
      <TopBar
        exitHref={exitHref}
        emoji={emoji}
        title={title}
        right={
          <>
            <span aria-hidden="true">
              {doneCount}/{steps.length}
            </span>
            <span className="sr-only">
              {doneCount} de {steps.length} feitos
            </span>
          </>
        }
      />
      <p className="sr-only" aria-live="polite">
        Passo {current + 1} de {steps.length}: {step.text}
      </p>

      <ol ref={stripRef} className="flex gap-2 overflow-x-auto py-1 px-0.5 -mx-0.5" aria-label="Passos da rotina">
        {steps.map((s, i) => {
          const isCurrent = i === current;
          return (
            <li key={s.id} className="shrink-0">
              <button
                type="button"
                data-index={i}
                onClick={() => goTo(i)}
                aria-current={isCurrent ? "step" : undefined}
                aria-label={`Passo ${i + 1}: ${s.text}${done[i] ? ", feito" : ""}${isCurrent ? ", agora" : ""}`}
                className="relative w-12 h-12 rounded-2xl flex items-center justify-center text-2xl leading-none"
                style={{
                  background: isCurrent ? "var(--accent-soft)" : "var(--card)",
                  border: `2px solid ${isCurrent ? "var(--accent)" : "var(--border)"}`,
                  opacity: done[i] && !isCurrent ? 0.45 : 1,
                }}
              >
                <span aria-hidden="true">{s.emoji}</span>
                {done[i] && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full text-[0.7rem] flex items-center justify-center text-white"
                    style={{ background: "var(--pos)" }}
                  >
                    ✓
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>

      <section
        key={step.id}
        className="kid-card current kid-step-in flex-1 flex flex-col items-center justify-center text-center gap-5 px-5 py-8"
        aria-label={`Passo ${current + 1} de ${steps.length}`}
      >
        <span className="kid-big-emoji" role="img" aria-label={emojiLabel(step.emoji) ?? step.text}>
          {step.emoji}
        </span>
        <p className="kid-big-text break-words max-w-full">{step.text}</p>
        {step.minutes ? <StepTimer minutes={step.minutes} /> : null}
      </section>

      <div className="flex gap-3">
        {current > 0 && (
          <button type="button" className="btn btn-ghost btn-lg" onClick={() => goTo(current - 1)} aria-label="Voltar ao passo anterior">
            ‹ Voltar
          </button>
        )}
        <ListenButton speech={speech} text={speechText(kind, steps, current)} className="flex-1" />
      </div>

      <button type="button" className="btn btn-lg w-full kid-done-btn" onClick={markDone}>
        Feito! ✓
      </button>
    </>
  );
}

// ───────────────────────── História social ─────────────────────────

function StoryPlayer({ routineId, title, emoji, steps, childName, canRecord, exitHref, kind }: Props) {
  const [page, setPage] = useState(0);
  const [finished, setFinished] = useState(false);
  const speech = useSpeech();
  const stopSpeech = speech.stop;
  const run = useRecordRun(routineId, canRecord);
  const last = steps.length - 1;
  const step = steps[page];

  const go = useCallback(
    (delta: -1 | 1) => {
      stopSpeech();
      setPage((p) => Math.min(last, Math.max(0, p + delta)));
    },
    [last, stopSpeech]
  );

  const finish = () => {
    speech.stop();
    setFinished(true);
    run.record(steps.length);
  };

  useEffect(() => {
    if (finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, finished]);

  if (finished) {
    return (
      <>
        <TopBar exitHref={exitHref} emoji={emoji} title={title} />
        <Celebration
          emoji="📖"
          heading="Fim da história"
          message={`Obrigado por ler, ${childName}!`}
          againLabel="Ler de novo"
          onAgain={() => {
            setPage(0);
            setFinished(false);
            run.reset();
          }}
          exitHref={exitHref}
          record={run}
        />
      </>
    );
  }

  return (
    <>
      <TopBar exitHref={exitHref} emoji={emoji} title={title} right={`${page + 1} de ${steps.length}`} />
      <p className="sr-only" aria-live="polite">
        Página {page + 1} de {steps.length}: {step.text}
      </p>

      <section
        key={step.id}
        className="kid-card current kid-step-in flex-1 flex flex-col items-center justify-center text-center gap-6 px-5 py-8"
        aria-label={`Página ${page + 1} de ${steps.length}`}
      >
        <span className="kid-big-emoji" role="img" aria-label={emojiLabel(step.emoji) ?? step.text}>
          {step.emoji}
        </span>
        <p className="kid-big-text break-words max-w-full">{step.text}</p>
      </section>

      <div className="flex justify-center gap-1.5" aria-hidden="true">
        {steps.map((s, i) => (
          <span
            key={s.id}
            className="w-2.5 h-2.5 rounded-full"
            style={{ background: i === page ? "var(--accent)" : i < page ? "var(--muted)" : "var(--fill-strong)" }}
          />
        ))}
      </div>

      <ListenButton speech={speech} text={speechText(kind, steps, page)} className="w-full" />

      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="btn btn-secondary btn-lg kid-done-btn" onClick={() => go(-1)} disabled={page === 0}>
          ‹ Anterior
        </button>
        {page < last ? (
          <button type="button" className="btn btn-lg kid-done-btn" onClick={() => go(1)}>
            Próximo ›
          </button>
        ) : (
          <button type="button" className="btn btn-lg kid-done-btn" onClick={finish}>
            Fim ✓
          </button>
        )}
      </div>
      <p className="sr-only">{stepCountLabel(kind, steps.length)}. Use as setas do teclado para virar a página.</p>
    </>
  );
}

// ───────────────────────── Primeiro / Depois ─────────────────────────

function FirstThenPlayer({ routineId, title, emoji, steps, childName, canRecord, exitHref, kind }: Props) {
  const [firstDone, setFirstDone] = useState(false);
  const speech = useSpeech();
  const run = useRecordRun(routineId, canRecord);
  const [first, then] = steps;

  const toggleFirst = () => {
    speech.stop();
    const next = !firstDone;
    setFirstDone(next);
    if (next) run.record(2);
  };

  const restart = () => {
    speech.stop();
    setFirstDone(false);
    run.reset();
  };

  const card = (step: KidStep | undefined, index: 0 | 1) => {
    if (!step) return <div />;
    const label = FIRST_THEN_LABELS[index];
    const active = index === 0 ? !firstDone : firstDone;
    const doneMark = index === 0 && firstDone;
    const content = (
      <>
        <span
          className="chip !text-[0.95rem] !px-3 !py-1"
          style={active ? { background: "var(--accent)", color: "var(--on-accent)" } : undefined}
        >
          {label}
        </span>
        <span className="text-[clamp(3.5rem,20vw,7rem)] leading-none relative" role="img" aria-label={emojiLabel(step.emoji) ?? step.text}>
          {step.emoji}
          {doneMark && (
            <span
              aria-hidden="true"
              className="absolute -top-2 -right-3 w-10 h-10 rounded-full text-xl flex items-center justify-center text-white"
              style={{ background: "var(--pos)" }}
            >
              ✓
            </span>
          )}
        </span>
        <span className="text-[clamp(1.1rem,4.8vw,1.7rem)] font-bold leading-tight break-words max-w-full">{step.text}</span>
      </>
    );
    const style: React.CSSProperties = {
      borderColor: active ? "var(--accent)" : doneMark ? "var(--pos)" : "var(--border)",
      opacity: index === 1 && !firstDone ? 0.6 : doneMark ? 0.75 : 1,
      background: active && index === 1 ? "var(--accent-soft)" : undefined,
    };
    const cls = "kid-card flex flex-col items-center justify-center text-center gap-3 px-3 py-6 min-h-[16rem] w-full";
    if (index === 0) {
      return (
        <button
          type="button"
          className={cls}
          style={style}
          onClick={toggleFirst}
          aria-pressed={firstDone}
          aria-label={`Primeiro: ${step.text}. ${firstDone ? "Feito. Toque para desfazer." : "Toque quando terminar."}`}
        >
          {content}
        </button>
      );
    }
    return (
      <div className={cls} style={style} aria-label={`Depois: ${step.text}`} role="group">
        {content}
      </div>
    );
  };

  return (
    <>
      <TopBar exitHref={exitHref} emoji={emoji} title={title} />

      <div className="flex-1 flex flex-col justify-center gap-5">
        <div className="grid grid-cols-2 gap-3 items-stretch">
          {card(first, 0)}
          {card(then, 1)}
        </div>

        <div className="text-center min-h-[4.5rem] flex flex-col items-center justify-center" aria-live="polite">
          {firstDone && then ? (
            <div className="kid-fade-in">
              <p className="kid-big-text">Agora: {then.text}! 🎉</p>
              <p className="text-lg text-muted mt-1">Muito bem, {childName}!</p>
            </div>
          ) : (
            <p className="text-lg text-muted">Toque no cartão “Primeiro” quando terminar.</p>
          )}
        </div>

        <ListenButton speech={speech} text={speechText(kind, steps, firstDone ? 1 : 0)} className="w-full" />

        {firstDone && (
          <button type="button" className="btn btn-secondary btn-lg w-full" onClick={restart}>
            ↺ Começar de novo
          </button>
        )}
        <RecordLine status={run.status} error={run.error} />
      </div>
    </>
  );
}
