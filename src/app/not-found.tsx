import Link from "next/link";

export const metadata = { title: "Página não encontrada" };

/** 404 em português, com caminho de volta (substitui a página padrão em inglês). */
export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm text-center">
        <div className="text-5xl mb-4" aria-hidden="true">🧭</div>
        <h1 className="page-title mb-2">Não encontramos esta página</h1>
        <p className="text-muted mb-6">
          O endereço pode estar errado, ou o item foi apagado ou não pertence à sua família.
        </p>
        <Link href="/" className="btn btn-lg w-full">
          Voltar para o início
        </Link>
      </div>
    </div>
  );
}
