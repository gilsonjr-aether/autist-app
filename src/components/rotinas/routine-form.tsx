"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { ChoiceGroup, Field, Notice } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ROUTINE_KINDS, ROUTINE_PERIODS } from "@/lib/constants";
import { DEFAULT_STEP_EMOJI } from "@/lib/routine-emojis";
import {
  FIRST_THEN_LABELS,
  MAX_STEPS,
  STEP_MINUTES_MAX,
  STEP_TEXT_MAX,
  TITLE_MAX,
  defaultEmojiForKind,
  stepNoun,
  type RoutineKind,
  type RoutinePeriod,
} from "@/lib/routines";
import { saveRoutine } from "@/actions/rotinas";
import { EmojiPickerDialog, emojiName } from "./emoji-picker";

export type EditableStep = { emoji: string; text: string; minutes: number | null };

export type RoutineFormInitial = {
  title: string;
  kind: RoutineKind;
  period: RoutinePeriod;
  emoji: string;
  steps: EditableStep[];
};

type Row = { key: number; emoji: string; text: string; minutes: string };

/** Picker aberto para o emoji da rotina ou de um passo (pela chave da linha). */
type PickerTarget = { kind: "routine" } | { kind: "step"; key: number } | null;

const PLACEHOLDERS: Record<RoutineKind, string[]> = {
  ROTINA: ["Ex.: Escovar os dentes", "Ex.: Vestir o pijama", "Ex.: Guardar os brinquedos"],
  HISTORIA: ["Ex.: Hoje eu vou ao dentista.", "Ex.: Eu espero a minha vez.", "Ex.: Depois eu volto para casa."],
  PRIMEIRO_DEPOIS: ["Ex.: Fazer a lição", "Ex.: Usar o tablet"],
};

function placeholder(kind: RoutineKind, i: number): string {
  const list = PLACEHOLDERS[kind];
  return list[Math.min(i, list.length - 1)];
}

/**
 * Formulário de rotina visual (criar e editar). Os passos são editados aqui
 * no cliente e vão para o servidor como JSON no campo oculto `steps`, onde
 * são validados de novo (1 a 20 passos; Primeiro/Depois com 2 cartões).
 */
export function RoutineForm({
  routineId,
  childId,
  childName,
  initial,
}: {
  routineId?: string;
  childId?: string;
  childName: string;
  initial: RoutineFormInitial;
}) {
  const editing = Boolean(routineId);
  const nextKey = useRef(0);
  const makeRow = (s: EditableStep): Row => ({
    key: nextKey.current++,
    emoji: s.emoji,
    text: s.text,
    minutes: s.minutes ? String(s.minutes) : "",
  });

  const [kind, setKind] = useState<RoutineKind>(initial.kind);
  const [emoji, setEmoji] = useState(initial.emoji);
  const [emojiTouched, setEmojiTouched] = useState(editing);
  const [rows, setRows] = useState<Row[]>(() => {
    const blank: EditableStep = { emoji: DEFAULT_STEP_EMOJI, text: "", minutes: null };
    const min = initial.kind === "PRIMEIRO_DEPOIS" ? 2 : 1;
    const list = [...initial.steps];
    while (list.length < min) list.push(blank);
    return list.map(makeRow);
  });
  const [picker, setPicker] = useState<PickerTarget>(null);
  const [announce, setAnnounce] = useState("");
  const [focusKey, setFocusKey] = useState<number | null>(null);
  const textRefs = useRef(new Map<number, HTMLInputElement>());
  const formId = useId();

  useEffect(() => {
    if (focusKey === null) return;
    textRefs.current.get(focusKey)?.focus();
    setFocusKey(null);
  }, [focusKey]);

  const firstThen = kind === "PRIMEIRO_DEPOIS";
  const visible = firstThen ? rows.slice(0, 2) : rows;
  const hidden = firstThen ? Math.max(0, rows.length - 2) : 0;
  const noun = stepNoun(kind);
  const nounCap = noun.charAt(0).toUpperCase() + noun.slice(1);

  const stepsJson = JSON.stringify(
    visible.map((r) => ({
      emoji: r.emoji,
      text: r.text,
      minutes: kind === "ROTINA" && r.minutes.trim() ? r.minutes.trim() : null,
    }))
  );

  const changeKind = (k: RoutineKind) => {
    setKind(k);
    if (!emojiTouched) setEmoji(defaultEmojiForKind(k));
    if (k === "PRIMEIRO_DEPOIS" && rows.length < 2) {
      setRows((rs) => [...rs, ...Array.from({ length: 2 - rs.length }, () => makeRow({ emoji: DEFAULT_STEP_EMOJI, text: "", minutes: null }))]);
    }
  };

  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const addStep = () => {
    if (rows.length >= MAX_STEPS) return;
    const row = makeRow({ emoji: DEFAULT_STEP_EMOJI, text: "", minutes: null });
    setRows((rs) => [...rs, row]);
    setFocusKey(row.key);
    setAnnounce(`${nounCap} ${rows.length + 1} adicionado. Escreva o texto.`);
  };

  const removeStep = (key: number) => {
    const index = rows.findIndex((r) => r.key === key);
    if (index < 0 || rows.length <= 1) return;
    setRows((rs) => rs.filter((r) => r.key !== key));
    setAnnounce(`${nounCap} ${index + 1} removido.`);
  };

  const move = (key: number, delta: -1 | 1) => {
    const i = rows.findIndex((r) => r.key === key);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= visible.length) return;
    setRows((rs) => {
      const copy = [...rs];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
    setAnnounce(firstThen ? "Primeiro e Depois trocados de lugar." : `${nounCap} movido para a posição ${j + 1}.`);
  };

  const pickerRow = picker?.kind === "step" ? rows.find((r) => r.key === picker.key) : undefined;
  const pickerIndex = pickerRow ? rows.indexOf(pickerRow) : -1;
  const pickerTitle =
    picker?.kind === "routine"
      ? "Emoji da rotina"
      : firstThen
        ? `Emoji do cartão “${FIRST_THEN_LABELS[pickerIndex] ?? ""}”`
        : `Emoji ${kind === "HISTORIA" ? "da página" : "do passo"} ${pickerIndex + 1}`;

  return (
    <>
      <ActionForm action={saveRoutine} className="space-y-6" id={formId}>
        {routineId && <input type="hidden" name="id" value={routineId} />}
        {!routineId && childId && <input type="hidden" name="childId" value={childId} />}
        <input type="hidden" name="emoji" value={emoji} />
        <input type="hidden" name="steps" value={stepsJson} />

        <fieldset>
          <legend className="block text-[0.8rem] font-medium text-muted mb-1.5 ml-0.5">Tipo</legend>
          <div className="grid gap-2">
            {ROUTINE_KINDS.map((k) => {
              const checked = kind === k.value;
              return (
                <label key={k.value} className="choice !rounded-2xl !justify-start !items-start w-full !py-3">
                  <input
                    type="radio"
                    name="kind"
                    value={k.value}
                    checked={checked}
                    onChange={() => changeKind(k.value)}
                  />
                  <span className="text-2xl leading-none mt-0.5" aria-hidden="true">
                    {k.emoji}
                  </span>
                  <span className="min-w-0">
                    <span className="block">{k.label}</span>
                    <span className="block text-[0.8rem] text-muted font-normal mt-0.5 whitespace-normal">{k.hint}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="flex items-end gap-3">
          <div className="shrink-0">
            <span className="block text-[0.8rem] font-medium text-muted mb-[0.35rem] ml-[0.2rem]" id={`${formId}-emoji`}>
              Emoji
            </span>
            <button
              type="button"
              onClick={() => setPicker({ kind: "routine" })}
              aria-labelledby={`${formId}-emoji`}
              aria-describedby={`${formId}-emoji-atual`}
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-[2rem] leading-none"
              style={{ background: "var(--fill)" }}
            >
              <span aria-hidden="true">{emoji}</span>
            </button>
            <span id={`${formId}-emoji-atual`} className="sr-only">
              Atual: {emojiName(emoji)}. Toque para trocar.
            </span>
          </div>
          <Field label="Nome" htmlFor={`${formId}-title`} className="flex-1 min-w-0">
            <input
              id={`${formId}-title`}
              name="title"
              className="input"
              required
              maxLength={TITLE_MAX}
              autoComplete="off"
              defaultValue={initial.title}
              placeholder={kind === "HISTORIA" ? "Ex.: Ida ao dentista" : kind === "PRIMEIRO_DEPOIS" ? "Ex.: Lição, depois tablet" : "Ex.: Rotina da manhã"}
            />
          </Field>
        </div>

        <div>
          <ChoiceGroup legend="Quando costuma acontecer?" name="period" options={ROUTINE_PERIODS} defaultValue={initial.period} />
          <p className="text-[0.78rem] text-muted mt-1 ml-0.5">Serve para organizar a lista de rotinas por parte do dia.</p>
        </div>

        <fieldset>
          <legend className="block text-[0.8rem] font-medium text-muted mb-1.5 ml-0.5">
            {firstThen ? "Cartões" : kind === "HISTORIA" ? "Páginas da história" : "Passos"}
          </legend>
          <p className="text-[0.85rem] text-muted mb-3 ml-0.5">
            {firstThen
              ? `Primeiro a tarefa, depois o que ${childName} gosta. Use palavras bem curtas.`
              : kind === "HISTORIA"
                ? "Uma frase por página, em primeira pessoa (“eu vou…”), contando o que vai acontecer."
                : `Um passo por vez, com frases curtas. Até ${MAX_STEPS} passos.`}
          </p>

          <ol className="space-y-3" aria-label={firstThen ? "Cartões" : kind === "HISTORIA" ? "Páginas" : "Passos"}>
            {visible.map((r, i) => {
              const label = firstThen ? FIRST_THEN_LABELS[i] : `${nounCap} ${i + 1}`;
              const textId = `${formId}-step-${r.key}`;
              const minId = `${formId}-min-${r.key}`;
              const near = r.text.length >= STEP_TEXT_MAX - 15;
              return (
                <li key={r.key} className="rounded-2xl p-3" style={{ background: "var(--fill)" }}>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className={firstThen ? "chip chip-accent" : "chip"}>{label}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon !w-10"
                        style={{ background: "transparent" }}
                        onClick={() => move(r.key, -1)}
                        disabled={i === 0}
                        aria-label={`Subir ${label.toLowerCase()}`}
                      >
                        <Icon name="arrowUp" size={18} stroke={2} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon !w-10"
                        style={{ background: "transparent" }}
                        onClick={() => move(r.key, 1)}
                        disabled={i === visible.length - 1}
                        aria-label={`Descer ${label.toLowerCase()}`}
                      >
                        <span className="inline-block rotate-180">
                          <Icon name="arrowUp" size={18} stroke={2} />
                        </span>
                      </button>
                      {!firstThen && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon !w-10 text-neg"
                          style={{ background: "transparent" }}
                          onClick={() => removeStep(r.key)}
                          disabled={rows.length <= 1}
                          aria-label={`Remover ${label.toLowerCase()}`}
                        >
                          <Icon name="trash" size={18} stroke={2} />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => setPicker({ kind: "step", key: r.key })}
                      className="shrink-0 w-14 h-14 rounded-2xl flex items-center justify-center text-[2rem] leading-none"
                      style={{ background: "var(--card)", border: "1px solid var(--border)" }}
                      aria-label={`Trocar emoji: ${label.toLowerCase()} (atual: ${emojiName(r.emoji)})`}
                    >
                      <span aria-hidden="true">{r.emoji}</span>
                    </button>
                    <div className="flex-1 min-w-0">
                      <label htmlFor={textId} className="sr-only">
                        Texto: {label.toLowerCase()}
                      </label>
                      <input
                        id={textId}
                        ref={(el) => {
                          if (el) textRefs.current.set(r.key, el);
                          else textRefs.current.delete(r.key);
                        }}
                        className="input"
                        style={{ background: "var(--card)", minHeight: 56 }}
                        value={r.text}
                        required
                        maxLength={STEP_TEXT_MAX}
                        autoComplete="off"
                        placeholder={placeholder(kind, i)}
                        onChange={(e) => update(r.key, { text: e.target.value })}
                        aria-describedby={near ? `${textId}-count` : undefined}
                      />
                      {near && (
                        <p id={`${textId}-count`} className="text-[0.75rem] text-muted mt-1 ml-0.5 num">
                          {r.text.length}/{STEP_TEXT_MAX} letras
                        </p>
                      )}
                    </div>
                  </div>
                  {kind === "ROTINA" && (
                    <div className="flex items-center gap-2 mt-2">
                      <label htmlFor={minId} className="!m-0 shrink-0 text-[0.8rem]">
                        ⏱️ Tempo (opcional)
                      </label>
                      <input
                        id={minId}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={STEP_MINUTES_MAX}
                        step={1}
                        className="input !min-h-10 text-center"
                        style={{ background: "var(--card)", maxWidth: "5.5rem" }}
                        value={r.minutes}
                        placeholder="—"
                        onChange={(e) => update(r.key, { minutes: e.target.value })}
                      />
                      <span className="text-[0.8rem] text-muted">min</span>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          {hidden > 0 && (
            <Notice className="mt-3">
              Primeiro / Depois usa só os 2 primeiros cartões. {hidden === 1 ? "O outro passo" : `Os outros ${hidden} passos`} não
              entra{hidden === 1 ? "" : "m"} se você salvar assim.
            </Notice>
          )}

          {!firstThen && (
            <div className="mt-3">
              <button type="button" className="btn btn-secondary w-full" onClick={addStep} disabled={rows.length >= MAX_STEPS}>
                <Icon name="plus" size={18} stroke={2} /> Adicionar {noun}
              </button>
              {rows.length >= MAX_STEPS && (
                <p className="text-[0.8rem] text-muted mt-1 text-center">
                  Chegou ao limite de {MAX_STEPS}. Sequências curtas costumam funcionar melhor.
                </p>
              )}
            </div>
          )}
          {kind === "ROTINA" && (
            <p className="text-[0.78rem] text-muted mt-2 ml-0.5">
              Com tempo, o modo criança mostra uma barra que vai esvaziando, sem som.
            </p>
          )}
        </fieldset>

        <p className="sr-only" aria-live="polite">
          {announce}
        </p>

        <SubmitButton className="btn btn-lg w-full" pendingLabel="Salvando…">
          {editing ? "Salvar alterações" : "Salvar rotina"}
        </SubmitButton>
      </ActionForm>

      <EmojiPickerDialog
        open={picker !== null && (picker.kind === "routine" || Boolean(pickerRow))}
        title={pickerTitle}
        current={picker?.kind === "routine" ? emoji : pickerRow?.emoji}
        onClose={() => setPicker(null)}
        onPick={(e) => {
          if (picker?.kind === "routine") {
            setEmoji(e);
            setEmojiTouched(true);
          } else if (picker?.kind === "step") {
            update(picker.key, { emoji: e });
          }
        }}
      />
    </>
  );
}
