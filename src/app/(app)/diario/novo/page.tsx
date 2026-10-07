import Link from "next/link";
import { requireActiveChild } from "@/lib/access";
import { LOG_TYPES } from "@/lib/constants";
import { childCallName, logTypeOption, newLogTitle, parseTipoParam, type LogType } from "@/lib/diary";
import { Notice, PageHeader } from "@/components/ui";
import { LogForm } from "@/components/diario/log-form";

export const metadata = { title: "Novo registro" };

const HINTS: Record<string, string> = {
  HUMOR: "Como está o dia, o clima, a energia",
  CRISE: "Gatilhos, duração, o que ajudou",
  SONO: "Hora de dormir, de acordar, despertares",
  ALIMENTACAO: "Como comeu e o que comeu",
  CONQUISTA: "Toda conquista conta",
  SAUDE: "Febre, dor, intestino, convulsão",
  NOTA: "Qualquer coisa que valha lembrar",
};

function intro(type: LogType, name: string): React.ReactNode {
  switch (type) {
    case "CRISE":
      return (
        <Notice title="Respire. 💙">
          Registrar ajuda a equipe a entender os gatilhos. Preencha só o que lembrar: tudo bem deixar campos em branco.
        </Notice>
      );
    case "SONO":
      return <p className="text-[0.95rem] text-muted">Registre a última noite de {name}. Uma estimativa dos horários já ajuda.</p>;
    case "ALIMENTACAO":
      return (
        <p className="text-[0.95rem] text-muted">
          Anote como foi a refeição. Alimentos novos experimentados entram na{" "}
          <Link href="/diario/alimentos" className="link">
            lista de seletividade
          </Link>
          .
        </p>
      );
    case "HUMOR":
      return <p className="text-[0.95rem] text-muted">Escolha o rostinho que mais combina com o momento de {name}.</p>;
    case "CONQUISTA":
      return (
        <Notice tone="pos">
          Toda conquista conta, das grandes às pequeninas. Que bom que você vai registrar esta! 🎉
        </Notice>
      );
    case "SAUDE":
      return (
        <p className="text-[0.95rem] text-muted">
          Registre sintomas e o que você observou. Isso ajuda a lembrar dos detalhes nas consultas.
        </p>
      );
    case "NOTA":
      return (
        <p className="text-[0.95rem] text-muted">
          Um comportamento novo, um recado da escola, uma dúvida para a terapia: anote aqui.
        </p>
      );
  }
}

export default async function NewLogPage({ searchParams }: { searchParams: Promise<{ tipo?: string | string[] }> }) {
  const { ctx, child } = await requireActiveChild();
  const { tipo: tipoRaw } = await searchParams;
  const tipo = parseTipoParam(tipoRaw);
  const name = childCallName(child);

  if (!ctx.canEdit) {
    return (
      <>
        <PageHeader title="Novo registro" back="/diario" backLabel="Diário" />
        <Notice tone="warn" title="Acesso somente de leitura">
          Você pode ver o diário de {name}, mas não registrar. Se precisar registrar, peça para a pessoa responsável pela família
          mudar o seu acesso.
        </Notice>
      </>
    );
  }

  if (!tipo) {
    return (
      <>
        <PageHeader title="O que você quer registrar?" back="/diario" backLabel="Diário" subtitle={`Sobre ${name}.`} />
        <div className="grid grid-cols-2 gap-2">
          {LOG_TYPES.map((t) => (
            <Link key={t.value} href={`/diario/novo?tipo=${t.value}`} className="tile">
              <span className="emoji" aria-hidden="true">
                {t.emoji}
              </span>
              <span>
                <span className="block">{t.label}</span>
                <span className="block text-[0.78rem] text-muted font-normal mt-0.5">{HINTS[t.value]}</span>
              </span>
            </Link>
          ))}
        </div>
      </>
    );
  }

  const opt = logTypeOption(tipo);
  return (
    <>
      <PageHeader title={newLogTitle(tipo)} emoji={opt.emoji} back="/diario" backLabel="Diário" />
      <div className="space-y-4">
        {intro(tipo, name)}
        <LogForm type={tipo} childId={child.id} childName={name} />
      </div>
    </>
  );
}
