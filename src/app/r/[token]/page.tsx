import type { Metadata } from "next";
import { findValidShareLink, loadReportData, registerShareView } from "@/lib/report";
import { lastDaysRange } from "@/lib/patterns";
import { formatDate } from "@/lib/dates";
import { ReportView } from "@/components/report/report-view";
import { ReportPrintButton } from "@/components/report/print-button";

/*
 * Relatório compartilhado (público, sem login; liberado no middleware).
 * Só leitura: nenhum controle de edição nem IA. O token nunca é gravado;
 * buscamos pelo SHA-256 dele.
 */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Relatório compartilhado",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  // Não vaza o endereço secreto para outros sites.
  referrer: "no-referrer",
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen px-4 py-6 md:py-10">
      <main className="max-w-2xl mx-auto">{children}</main>
    </div>
  );
}

function Unavailable() {
  return (
    <Shell>
      <div className="card p-6 text-center space-y-3 mt-10">
        <div className="text-4xl" aria-hidden="true">
          🔒
        </div>
        <h1 className="display text-xl">Este relatório não está disponível</h1>
        <p className="text-[0.95rem] text-muted">
          O link pode ter expirado ou sido cancelado pela família. Se você ainda precisa ver o relatório, peça um novo link a
          quem enviou.
        </p>
      </div>
      <p className="text-center text-[0.8rem] text-muted mt-6">Caminho Azul</p>
    </Shell>
  );
}

export default async function SharedReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const link = await findValidShareLink(token);
  if (!link) return <Unavailable />;

  await registerShareView(link.id);
  const { from, to } = lastDaysRange(link.periodDays);
  const data = await loadReportData(link.childId, from, to);

  return (
    <Shell>
      <div className="space-y-5">
        <div className="notice flex flex-wrap items-center justify-between gap-2 print:!bg-transparent print:!px-0">
          <p className="text-[0.9rem]">
            <span aria-hidden="true">🔗 </span>
            Relatório compartilhado pela família · válido até {formatDate(link.expiresAt)}
          </p>
          <ReportPrintButton label="Imprimir / PDF" className="btn btn-secondary btn-sm" />
        </div>
        <ReportView data={data} />
        <p className="text-center text-[0.8rem] text-muted">
          Caminho Azul · organização do cuidado feita pela família. Só leitura.
        </p>
      </div>
    </Shell>
  );
}
