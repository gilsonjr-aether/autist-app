import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "@/components/auth-forms";
import { getCurrentUser, hasDatabase } from "@/lib/auth";

export const metadata = { title: "Entrar" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!hasDatabase()) redirect("/configurar");
  if (await getCurrentUser()) redirect("/");
  const { next } = await searchParams;
  return (
    <AuthShell
      title="Caminho Azul"
      subtitle="Entre para cuidar do dia de hoje."
      footer={
        <>
          <p>
            Ainda não tem conta?{" "}
            <Link href={next ? `/registro?next=${encodeURIComponent(next)}` : "/registro"} className="link">
              Cadastre-se
            </Link>
          </p>
          <p className="text-[0.8rem]">
            <Link href="/privacidade" className="link">Privacidade</Link> · <Link href="/termos" className="link">Termos</Link>
          </p>
        </>
      }
    >
      <LoginForm next={next} />
    </AuthShell>
  );
}
