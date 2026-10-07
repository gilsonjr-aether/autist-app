"use client";

import Link from "next/link";

/** Erro inesperado em português, sem expor detalhes técnicos. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm text-center">
        <div className="text-5xl mb-4" aria-hidden="true">🌧️</div>
        <h1 className="page-title mb-2">Algo não saiu como esperado</h1>
        <p className="text-muted mb-6">Nada do que você já salvou foi perdido. Tente de novo em instantes.</p>
        <div className="space-y-2">
          <button className="btn btn-lg w-full" onClick={() => reset()}>
            Tentar de novo
          </button>
          <Link href="/" className="btn btn-ghost w-full">
            Voltar para o início
          </Link>
        </div>
      </div>
    </div>
  );
}
