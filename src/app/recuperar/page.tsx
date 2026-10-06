import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { RecoverForm } from "@/components/auth-forms";

export const metadata = { title: "Recuperar acesso" };

export default function RecoverPage() {
  return (
    <AuthShell
      title="Recuperar acesso"
      subtitle="Use o código de recuperação que você guardou ao criar a conta (formato XXXX-XXXX-XXXX)."
      footer={
        <>
          <p className="text-[0.85rem]">
            Não tem o código? Peça para quem é responsável principal da família convidar você de novo, ou crie uma nova conta.
          </p>
          <p>
            <Link href="/login" className="link">Voltar para o login</Link>
          </p>
        </>
      }
    >
      <RecoverForm />
    </AuthShell>
  );
}
