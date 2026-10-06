import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { RegisterForm } from "@/components/auth-forms";
import { getCurrentUser, hasDatabase } from "@/lib/auth";

export const metadata = { title: "Criar conta" };
export const dynamic = "force-dynamic";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!hasDatabase()) redirect("/configurar");
  if (await getCurrentUser()) redirect("/");
  const { next } = await searchParams;
  return (
    <AuthShell
      title="Criar conta"
      subtitle="Leva um minuto. Seus dados ficam protegidos e só você decide com quem compartilhar."
      footer={
        <p>
          Já tem conta?{" "}
          <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="link">
            Entrar
          </Link>
        </p>
      }
    >
      <RegisterForm next={next} />
    </AuthShell>
  );
}
