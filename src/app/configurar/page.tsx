import { AuthShell } from "@/components/auth-shell";

export const metadata = { title: "Configuração" };

export default function SetupPage() {
  const missing = [
    !process.env.DATABASE_URL && "DATABASE_URL (banco Neon)",
    !process.env.AUTH_SECRET && "AUTH_SECRET",
    !process.env.DATA_ENCRYPTION_KEY && "DATA_ENCRYPTION_KEY",
  ].filter(Boolean) as string[];
  return (
    <AuthShell title="Quase pronto" subtitle="O app está publicado, mas falta conectar o banco de dados.">
      <div className="card p-5 space-y-3 text-[0.92rem]">
        {missing.length === 0 ? (
          <p>Tudo configurado. <a className="link" href="/login">Ir para o login</a>.</p>
        ) : (
          <>
            <p>Variáveis que faltam:</p>
            <ul className="list-disc pl-5">
              {missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
            <ol className="list-decimal pl-5 space-y-1.5">
              <li>Na Vercel, abra o projeto e vá em <b>Storage → Create Database → Neon</b>.</li>
              <li>Escolha a região <b>São Paulo (sa-east-1)</b> e conecte ao projeto.</li>
              <li>Faça um novo deploy. As tabelas são criadas automaticamente no build.</li>
            </ol>
          </>
        )}
      </div>
    </AuthShell>
  );
}
