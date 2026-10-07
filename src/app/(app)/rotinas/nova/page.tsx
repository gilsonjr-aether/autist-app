import Link from "next/link";
import { requireActiveChild } from "@/lib/access";
import { DEFAULT_STEP_EMOJI } from "@/lib/routine-emojis";
import { childDisplayName, defaultEmojiForKind, firstParam, isRoutineKind, type RoutineKind } from "@/lib/routines";
import { Notice, PageHeader } from "@/components/ui";
import { RoutineForm } from "@/components/rotinas/routine-form";

export const metadata = { title: "Nova rotina" };

export default async function NewRoutinePage({ searchParams }: { searchParams: Promise<{ tipo?: string | string[] }> }) {
  const { ctx, child } = await requireActiveChild();
  const { tipo } = await searchParams;
  const name = childDisplayName(child);

  if (!ctx.canEdit) {
    return (
      <>
        <PageHeader title="Nova rotina" back="/rotinas" backLabel="Rotinas" />
        <Notice tone="warn" title="Acesso somente de leitura">
          Você pode abrir as rotinas de {name} com a criança, mas não criar novas. Se precisar, peça para a pessoa responsável
          pela família mudar o seu acesso.
        </Notice>
      </>
    );
  }

  const wanted = firstParam(tipo);
  const kind: RoutineKind = isRoutineKind(wanted) ? wanted : "ROTINA";
  const blank = { emoji: DEFAULT_STEP_EMOJI, text: "", minutes: null };

  return (
    <>
      <PageHeader title="Nova rotina" back="/rotinas" backLabel="Rotinas" subtitle={`Para ${name}.`} />
      <div className="space-y-4">
        <p className="text-[0.95rem] text-muted">
          Monte a sequência com figuras e frases curtas. Prefere ganhar tempo?{" "}
          <Link href="/rotinas#modelos" className="link">
            Comece por um modelo pronto
          </Link>
          .
        </p>
        <div className="card p-4 sm:p-5">
          <RoutineForm
            childId={child.id}
            childName={name}
            initial={{
              title: "",
              kind,
              period: "QUALQUER",
              emoji: defaultEmojiForKind(kind),
              steps: kind === "PRIMEIRO_DEPOIS" ? [blank, { ...blank }] : [blank],
            }}
          />
        </div>
      </div>
    </>
  );
}
