import Link from "next/link";

/** Moldura para páginas públicas de leitura (privacidade, termos). */
export function PublicPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen px-4 py-10">
      <article className="max-w-2xl mx-auto">
        <Link href="/" className="link text-[0.9rem]">← Caminho Azul</Link>
        <h1 className="page-title mt-4 mb-1">{title}</h1>
        <p className="text-muted text-[0.85rem] mb-6">Atualizado em {updated}</p>
        <div className="card p-5 prose-ca">{children}</div>
      </article>
    </div>
  );
}
