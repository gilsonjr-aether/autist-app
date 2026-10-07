import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { ChoiceGroup, Field } from "@/components/ui";
import { CHILD_EMOJIS, DIAGNOSIS_STATUS, RELATIONS } from "@/lib/constants";
import { createFamilyAction } from "@/actions/onboarding";
import { todayKey } from "@/lib/dates";

export const metadata = { title: "Boas-vindas" };
export const dynamic = "force-dynamic";

export default async function WelcomePage() {
  const user = await requireUser();
  if (await prisma.membership.findFirst({ where: { userId: user.id } })) redirect("/");
  const first = user.name.split(" ")[0];
  return (
    <AuthShell title={`Olá, ${first}!`} subtitle="Vamos começar pela criança que você cuida. Você pode completar o resto depois.">
      <div className="card p-5">
        <ActionForm action={createFamilyAction} className="space-y-5">
          <Field label="Você é…" htmlFor="relation">
            <select id="relation" name="relation" className="input" defaultValue="MAE">
              {RELATIONS.filter((r) => !["TERAPEUTA", "PROFESSOR"].includes(r.value)).map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Nome da criança" htmlFor="childName">
            <input id="childName" name="childName" className="input" required maxLength={60} autoComplete="off" />
          </Field>
          <Field label="Data de nascimento (opcional)" htmlFor="birthDate" hint="Ajuda a mostrar conteúdo certo para a idade.">
            <input id="birthDate" name="birthDate" type="date" className="input" max={todayKey()} />
          </Field>
          <ChoiceGroup legend="Situação hoje" name="diagnosisStatus" options={DIAGNOSIS_STATUS} defaultValue="DIAGNOSTICADO" />
          <ChoiceGroup
            legend="Escolha um símbolo"
            name="emoji"
            options={CHILD_EMOJIS.map((e) => ({ value: e, label: e }))}
            defaultValue="🧩"
          />
          <label className="flex items-start gap-2.5 !text-[0.85rem] !text-[var(--text)] !font-normal !m-0 cursor-pointer notice">
            <input type="checkbox" name="guardianConsent" required className="mt-0.5 shrink-0" />
            <span>
              <strong>Sou mãe, pai ou responsável legal</strong> por esta criança e autorizo o Caminho Azul a guardar os dados
              dela, inclusive de saúde, só para organizar o cuidado, como explica a{" "}
              <a href="/privacidade" className="link" target="_blank">
                política de privacidade
              </a>
              . Posso apagar tudo quando quiser.
            </span>
          </label>
          <SubmitButton className="btn btn-lg w-full" pendingLabel="Preparando…">
            Começar
          </SubmitButton>
        </ActionForm>
      </div>
    </AuthShell>
  );
}
