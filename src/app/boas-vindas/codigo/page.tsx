import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { AuthShell } from "@/components/auth-shell";
import { RecoveryCodeGenerator } from "@/components/recovery-code";

export const metadata = { title: "Proteja sua conta" };
export const dynamic = "force-dynamic";

export default async function RecoveryStepPage() {
  const user = await requireUser();
  return (
    <AuthShell title="Proteja sua conta" subtitle="O Caminho Azul não usa e-mail para recuperar senha. Em vez disso, você guarda um código só seu.">
      <div className="card p-5 space-y-4">
        <RecoveryCodeGenerator hasCode={Boolean(user.recoveryCodeHash)} needsTotp={user.totpEnabled} />
        <Link href="/" className="btn btn-ghost w-full">
          Continuar para o app
        </Link>
      </div>
    </AuthShell>
  );
}
