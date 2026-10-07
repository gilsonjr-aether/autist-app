import Link from "next/link";

export default function KidRoutineNotFound() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 px-6 py-10 max-w-md mx-auto">
      <span className="text-7xl leading-none" aria-hidden="true">
        🔎
      </span>
      <h1 className="page-title">Rotina não encontrada</h1>
      <p className="text-muted">Ela pode ter sido excluída por alguém da família, ou o link está incompleto.</p>
      <Link href="/rotinas" className="btn btn-lg">
        Voltar para as rotinas
      </Link>
    </div>
  );
}
