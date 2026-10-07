import Link from "next/link";
import { getActiveChild, requireFamily } from "@/lib/access";
import { List, Notice, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { LETTERS } from "@/lib/content/letters";
import { childCallName } from "../_lib/data";

export const metadata = { title: "Modelos de documentos" };

export default async function LettersPage() {
  const ctx = await requireFamily();
  const child = await getActiveChild(ctx);
  const name = child ? childCallName(child) : null;

  return (
    <>
      <PageHeader
        back="/direitos"
        backLabel="Direitos"
        title="Modelos de documentos"
        emoji="📄"
        subtitle="Pedidos prontos para a escola, o plano de saúde e as consultas. Você revisa, completa e envia."
      />

      <div className="space-y-6">
        {!ctx.canEdit ? (
          <Notice tone="warn" title="Acesso somente de leitura">
            Os modelos são preenchidos e assinados pela família responsável. Você pode ver como é cada texto, sem os dados
            da criança.
          </Notice>
        ) : name ? (
          <Notice>
            Os modelos já vêm preenchidos com os dados de <strong>{name}</strong> e com o seu nome. Quanto mais completa a{" "}
            <Link href="/crianca" className="link">
              ficha da criança
            </Link>
            , menos espaços em branco.
          </Notice>
        ) : (
          <Notice>
            Cadastre a criança para os modelos virem preenchidos com o nome, a data de nascimento e a escola.{" "}
            <Link href="/crianca/nova" className="link">
              Cadastrar agora
            </Link>
          </Notice>
        )}

        <List>
          {LETTERS.map((l) => (
            <Link key={l.key} href={`/direitos/modelos/${l.key}`} className="row !items-start">
              <span className="avatar" aria-hidden="true">
                {l.emoji}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-medium leading-snug">{l.title}</span>
                <span className="block text-[0.78rem] text-accent font-medium mt-0.5">{l.audience}</span>
                <span className="block text-[0.82rem] text-muted mt-0.5 leading-snug">{l.description}</span>
              </span>
              <Icon name="chevronRight" size={16} stroke={2.2} className="chev self-center" />
            </Link>
          ))}
        </List>

        <Notice tone="warn" title="Modelo de apoio">
          Revise sempre antes de enviar e tire o que não quiser compartilhar. Guarde uma cópia e anote o protocolo. Em
          caso de negativa, procure a Defensoria Pública, que atende de graça quem não pode pagar advogado.
        </Notice>
      </div>
    </>
  );
}
