import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { TwoFactorForm } from "@/components/auth-forms";
import { pendingTwoFactorUserId } from "@/lib/auth";

export const metadata = { title: "Verificação em duas etapas" };
export const dynamic = "force-dynamic";

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!(await pendingTwoFactorUserId())) redirect("/login");
  const { next } = await searchParams;
  return (
    <AuthShell
      title="Verificação"
      subtitle="Abra seu aplicativo autenticador e digite o código do Caminho Azul."
      footer={
        <p className="text-[0.85rem]">
          Perdeu o celular?{" "}
          <Link href="/recuperar" className="link">
            Use o código de recuperação
          </Link>
        </p>
      }
    >
      <TwoFactorForm next={next} />
    </AuthShell>
  );
}
