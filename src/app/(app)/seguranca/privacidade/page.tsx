import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { isAiConfigured } from "@/lib/ai";
import { Card, LinkRow, List, Notice, PageHeader } from "@/components/ui";
import { Icon, RowIcon } from "@/components/icons";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { OnOffChip } from "@/components/seguranca/status-row";
import { setAiConsent } from "@/actions/seguranca";

export const metadata = { title: "Privacidade" };

export default async function PrivacyPage() {
  const user = await requireUser();
  const aiReady = isAiConfigured();

  return (
    <>
      <PageHeader
        back="/seguranca"
        backLabel="Segurança"
        title="Privacidade"
        subtitle="Você decide o que acontece com os seus dados e os da sua família."
      />

      <div className="space-y-7">
        <section aria-labelledby="ia" className="space-y-2">
          <h2 id="ia" className="section-title">
            Resumo com inteligência artificial
          </h2>
          <div className="card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">Resumo com IA nos relatórios</span>
              <OnOffChip on={user.aiConsent} onLabel="Ativado" offLabel="Desligado" />
            </div>
            <p className="text-[0.92rem]">
              Na tela de Relatórios, você pode pedir um resumo escrito por inteligência artificial (IA), com perguntas para levar à
              equipe da criança.
            </p>
            <p className="text-[0.92rem]">
              Para escrever esse resumo, o Caminho Azul envia ao provedor de IA (a <strong>Anthropic</strong>, empresa que faz o
              assistente Claude) <strong>os números do período e trechos do diário</strong>, como os registros de crise,{" "}
              <strong>sem o nome da criança</strong> e sem nomes de pessoas. O resumo não fica salvo no app.
            </p>
            <ul className="space-y-1.5 text-[0.88rem] text-muted list-disc pl-5">
              <li>Vem desligado e só funciona se você ativar.</li>
              <li>
                Só a <strong>responsável principal</strong> da família pode gerar o resumo, e vale o consentimento dela. Para as
                outras pessoas, esta opção não envia nada.
              </li>
              <li>Você pode desativar a qualquer momento. Depois disso, nada mais é enviado.</li>
              <li>O resumo descreve os registros. Ele não faz diagnóstico nem indica tratamento.</li>
            </ul>
            {!aiReady && (
              <p className="text-[0.85rem] text-warn">
                O resumo com IA ainda não está disponível neste momento. A sua escolha fica guardada.
              </p>
            )}
            <ActionForm action={setAiConsent} className="space-y-2">
              <input type="hidden" name="aiConsent" value={user.aiConsent ? "off" : "on"} />
              {user.aiConsent ? (
                <SubmitButton className="btn btn-secondary w-full" pendingLabel="Desativando…">
                  Desativar o resumo com IA
                </SubmitButton>
              ) : (
                <SubmitButton className="btn w-full" pendingLabel="Ativando…">
                  <Icon name="sparkle" size={18} /> Concordo e quero ativar
                </SubmitButton>
              )}
            </ActionForm>
          </div>
        </section>

        <section id="meus-dados" aria-labelledby="dados" className="space-y-2 scroll-mt-6">
          <h2 id="dados" className="section-title">
            Baixar meus dados
          </h2>
          <div className="card p-4 space-y-3">
            <p className="text-[0.92rem]">
              Baixe uma cópia de tudo o que está guardado na sua conta: seus dados, os check-ins do Cuidar de mim e o histórico de
              acessos. Das famílias em que você registra ou edita, vêm também as fichas das crianças, a agenda e a presença, o
              diário, os alimentos, as conquistas, as medicações e doses, os documentos, as perguntas, as rotinas, os direitos e
              os contatos.
            </p>
            <p className="text-[0.85rem] text-muted">
              Famílias em que você só visualiza não entram: os dados delas pertencem a quem cuida. O arquivo vem no formato JSON,
              que abre em qualquer computador e pode ser levado para outro serviço. Senhas e códigos de segurança nunca vão no
              arquivo.
            </p>
            <Notice tone="warn">
              O arquivo tem dados de saúde e não tem senha. Guarde em lugar seguro e não envie por WhatsApp ou grupos.
            </Notice>
            <a href="/api/exportar" download className="btn btn-lg w-full">
              <Icon name="download" size={20} /> Baixar meus dados
            </a>
          </div>
        </section>

        <Card title="Como protegemos os seus dados">
          <ul className="space-y-3 text-[0.92rem]">
            <li className="flex gap-3">
              <span aria-hidden="true">🔒</span>
              <span>A senha é guardada embaralhada: nem a equipe do Caminho Azul consegue ler.</span>
            </li>
            <li className="flex gap-3">
              <span aria-hidden="true">🗝️</span>
              <span>
                Anotações do diário, a ficha da criança, observações de saúde, perguntas para a consulta e outras anotações são
                guardadas criptografadas (AES-256). Nomes de remédios, tipos de documento e alimentos ficam legíveis no banco para
                o app conseguir organizar e lembrar.
              </span>
            </li>
            <li className="flex gap-3">
              <span aria-hidden="true">👥</span>
              <span>Cada pessoa da família só faz o que o papel dela permite. Quem só visualiza não muda nada.</span>
            </li>
            <li className="flex gap-3">
              <span aria-hidden="true">🔗</span>
              <span>Links de relatório para a equipe têm prazo de validade e podem ser cancelados quando você quiser.</span>
            </li>
          </ul>
        </Card>

        <List title="Documentos e direitos">
          <LinkRow href="/privacidade" icon={<RowIcon name="shield" color="#2e7d9b" />} title="Política de privacidade" />
          <LinkRow href="/termos" icon={<RowIcon name="file" color="#4a6fa5" />} title="Termos de uso" />
          <LinkRow
            href="/seguranca/excluir-conta"
            icon={<RowIcon name="trash" color="#c2412d" />}
            title="Excluir minha conta"
            subtitle="Pela LGPD, você pode pedir a exclusão quando quiser"
          />
        </List>

        <p className="text-[0.82rem] text-muted">
          Pela Lei Geral de Proteção de Dados (LGPD), você pode ver, corrigir, baixar e excluir os seus dados. Para corrigir nome
          e e-mail, use{" "}
          <Link href="/seguranca/conta" className="link">
            Nome, e-mail e tema
          </Link>
          .
        </p>
      </div>
    </>
  );
}
