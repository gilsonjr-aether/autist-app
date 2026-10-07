"use client";

import { useActionState, useEffect, useState } from "react";
import { generateAiSummary } from "@/actions/relatorios";
import { summaryPlainText } from "@/lib/report-utils";
import { Chip } from "@/components/ui";
import { Icon } from "@/components/icons";
import { SummaryText } from "./summary-text";

/**
 * Bloco "Resumo com IA" de /relatorios/ver. Só é montado quando a chave da
 * API existe e quem vê é a responsável principal (OWNER) com consentimento
 * dado. O texto vive só nesta tela.
 */
export function AiSummary({
  childId,
  de,
  ate,
  remaining: initialRemaining,
  limit,
}: {
  childId: string;
  de: string;
  ate: string;
  remaining: number;
  limit: number;
}) {
  const [state, formAction, pending] = useActionState(generateAiSummary, undefined);
  const [copy, setCopy] = useState<"idle" | "ok" | "fail">("idle");
  const remaining = state?.remaining ?? initialRemaining;
  const text = state?.text;

  useEffect(() => {
    if (copy === "idle") return;
    const t = setTimeout(() => setCopy("idle"), 2500);
    return () => clearTimeout(t);
  }, [copy]);

  async function copyText() {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(summaryPlainText(text));
      setCopy("ok");
    } catch {
      setCopy("fail");
    }
  }

  return (
    <section aria-labelledby="resumo-ia" className="space-y-3">
      <div className="no-print card p-4 space-y-3">
        <div className="flex items-center gap-2">
          <span className="text-accent">
            <Icon name="sparkle" size={20} />
          </span>
          <h2 id="resumo-ia" className="font-semibold">
            Resumo com IA
          </h2>
          <Chip>Opcional</Chip>
        </div>
        <p className="text-[0.9rem] text-muted">
          Um assistente de inteligência artificial lê os números e as crises deste período, sem nomes, e escreve um resumo
          curto com perguntas para levar à equipe. O texto não fica salvo no app.
        </p>
        <form action={formAction}>
          <input type="hidden" name="childId" value={childId} />
          <input type="hidden" name="de" value={de} />
          <input type="hidden" name="ate" value={ate} />
          <button className="btn btn-tinted w-full" disabled={pending || remaining <= 0} aria-busy={pending}>
            <Icon name="sparkle" size={18} />
            {pending ? "Escrevendo o resumo…" : text ? "Gerar outro resumo" : "Gerar resumo com IA"}
          </button>
        </form>
        <div aria-live="polite" className="space-y-1">
          {pending && (
            <p role="status" className="text-[0.85rem] text-muted">
              Isso pode levar até um minuto. Pode continuar lendo o relatório enquanto isso.
            </p>
          )}
          {!pending && state?.error && (
            <p role="alert" className="text-neg text-[0.9rem] font-medium">
              {state.error}
            </p>
          )}
        </div>
        <p className="text-[0.78rem] text-muted">
          {remaining > 0
            ? `Você pode gerar até ${limit} resumos por dia. ${remaining === 1 ? "Resta 1 hoje." : `Restam ${remaining} hoje.`}`
            : `Você já usou os ${limit} resumos de hoje. Amanhã dá para gerar de novo.`}
        </p>
      </div>

      {text && (
        <article className="card p-5 space-y-4" aria-labelledby="resumo-ia-texto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="resumo-ia-texto" className="font-semibold text-[1.05rem]">
              Resumo dos registros
            </h2>
            <Chip tone="accent">Escrito por IA</Chip>
          </div>
          <SummaryText text={text} />
          <p className="text-[0.8rem] text-muted border-t border-[var(--separator)] pt-3">
            Texto escrito por inteligência artificial a partir dos registros da família neste período. Pode conter erros:
            confira antes de usar. Não é diagnóstico e não substitui a avaliação de profissionais.
          </p>
          <div className="no-print flex flex-wrap items-center gap-2">
            <button type="button" onClick={copyText} className="btn btn-secondary btn-sm">
              {copy === "ok" ? "✓ Texto copiado" : "Copiar texto"}
            </button>
            <span role="status" className="text-[0.8rem] text-muted">
              {copy === "fail" ? "Não deu para copiar sozinho. Selecione o texto e copie." : ""}
            </span>
          </div>
        </article>
      )}
    </section>
  );
}
