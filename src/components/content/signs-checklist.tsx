"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import {
  REGRESSION_ADVICE,
  REGRESSION_SIGN,
  SIGNS_GUIDANCE,
  SIGN_BANDS,
  getSignBand,
  groupMarkedSigns,
  type SignBandKey,
} from "@/lib/content/signs";

/**
 * Lista educativa de sinais de alerta, com caixas de marcar por faixa de
 * idade. NÃO soma, não pontua e não calcula risco: o que a pessoa marca só
 * serve para levar ao pediatra (botão Imprimir). Nada é salvo nem enviado.
 */
export function SignsChecklist({
  defaultBand,
  bandHint,
  childName,
  todayLabel,
}: {
  defaultBand: SignBandKey;
  /** Explica por que a faixa veio pré-selecionada (idade da criança). */
  bandHint?: string | null;
  childName?: string | null;
  /** Data de hoje já formatada (fuso de Brasília), para a impressão. */
  todayLabel: string;
}) {
  const [band, setBand] = useState<SignBandKey>(defaultBand);
  const [marked, setMarked] = useState<ReadonlySet<string>>(() => new Set());
  const current = getSignBand(band);
  const groups = groupMarkedSigns(marked);
  const regression = marked.has(REGRESSION_SIGN.id);
  const otherBands = groups.filter((g) => g.band.key !== band).map((g) => g.band.label);
  const anyMarked = marked.size > 0;

  function toggle(id: string, on: boolean) {
    setMarked((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function clearAll() {
    if (window.confirm("Desmarcar todos os sinais?")) setMarked(new Set());
  }

  return (
    <>
      <div className="no-print space-y-5">
        <fieldset>
          <legend className="section-title !ml-1">Faixa de idade</legend>
          <div className="choices">
            {SIGN_BANDS.map((b) => (
              <label key={b.key} className="choice">
                <input
                  type="radio"
                  name="faixa"
                  value={b.key}
                  checked={band === b.key}
                  onChange={() => setBand(b.key)}
                />
                <span>{b.label}</span>
              </label>
            ))}
          </div>
          {bandHint && <p className="text-[0.8rem] text-muted mt-2 ml-1">{bandHint}</p>}
        </fieldset>

        <div className="notice notice-danger">
          <label className="flex items-start gap-3 !m-0 cursor-pointer" style={{ color: "var(--text)" }}>
            <input
              type="checkbox"
              className="mt-1 shrink-0"
              checked={regression}
              onChange={(e) => toggle(REGRESSION_SIGN.id, e.target.checked)}
            />
            <span className="text-[0.95rem]">
              <span className="block font-semibold">Em qualquer idade</span>
              <span className="block">{REGRESSION_SIGN.text}</span>
            </span>
          </label>
          <p className="text-[0.9rem] font-medium mt-2 ml-[30px]">{REGRESSION_ADVICE}</p>
        </div>

        <section aria-labelledby="sinais-faixa">
          <h2 id="sinais-faixa" className="section-title">
            Sinais por volta de {current.label}
          </h2>
          <div className="list">
            {current.signs.map((s) => (
              <label key={s.id} className="row cursor-pointer !m-0 !items-start">
                <input
                  type="checkbox"
                  className="mt-0.5 shrink-0"
                  checked={marked.has(s.id)}
                  onChange={(e) => toggle(s.id, e.target.checked)}
                />
                <span className="text-[0.95rem] leading-snug">{s.text}</span>
              </label>
            ))}
          </div>
          <p className="section-footer">
            Marque o que você percebe com frequência, não só uma vez. Cada criança tem o seu ritmo.
          </p>
          {otherBands.length > 0 && (
            <p className="text-[0.85rem] text-muted mt-2 ml-1">
              Você também marcou sinais em: {otherBands.join(", ")}. Eles entram na impressão.
            </p>
          )}
        </section>

        <div className="notice" role="note">
          <p className="font-semibold mb-0.5">Importante</p>
          <p>{SIGNS_GUIDANCE}</p>
        </div>

        <div className="space-y-2">
          <button type="button" className="btn btn-lg w-full" onClick={() => window.print()}>
            <Icon name="printer" size={20} /> {anyMarked ? "Imprimir a lista marcada" : "Imprimir a lista"}
          </button>
          {anyMarked && (
            <button type="button" className="btn btn-ghost w-full" onClick={clearAll}>
              Desmarcar tudo
            </button>
          )}
          <p className="text-[0.8rem] text-muted text-center">
            O que você marca fica só nesta tela: não é salvo nem enviado para ninguém.
          </p>
        </div>
      </div>

      {/* Só aparece na impressão / PDF */}
      <div className="print-only" aria-hidden="true" style={{ fontSize: "11pt", lineHeight: 1.5 }}>
        <h1 style={{ fontSize: "16pt", fontWeight: 700, marginBottom: "4pt" }}>Sinais observados no desenvolvimento</h1>
        <p style={{ marginBottom: "10pt" }}>
          Criança: {childName?.trim() || "____________________"} · Data: {todayLabel}
        </p>
        {regression && (
          <p style={{ marginBottom: "10pt", fontWeight: 600 }}>
            Atenção: {REGRESSION_SIGN.text}. {REGRESSION_ADVICE}
          </p>
        )}
        {groups.length === 0 && !regression && (
          <p style={{ marginBottom: "10pt" }}>Nenhum sinal foi marcado. Lista para conversar com o pediatra.</p>
        )}
        {groups.map((g) => (
          <section key={g.band.key} style={{ marginBottom: "10pt" }}>
            <h2 style={{ fontSize: "12pt", fontWeight: 700 }}>Por volta de {g.band.label}</h2>
            <ul style={{ listStyle: "disc", paddingLeft: "18pt" }}>
              {g.signs.map((s) => (
                <li key={s.id}>{s.text}</li>
              ))}
            </ul>
          </section>
        ))}
        <p style={{ margin: "14pt 0" }}>
          Observações da família:
          <br />
          ________________________________________________________________________________
          <br />
          ________________________________________________________________________________
        </p>
        <p style={{ marginBottom: "6pt" }}>{SIGNS_GUIDANCE}</p>
        <p style={{ fontSize: "9pt" }}>
          Lista educativa do app Caminho Azul, baseada em sinais citados pelo CDC (“Learn the Signs. Act Early.”) e pela
          Sociedade Brasileira de Pediatria. Não é teste de triagem e não faz diagnóstico.
        </p>
      </div>
    </>
  );
}
