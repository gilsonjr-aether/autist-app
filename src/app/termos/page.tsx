import { PublicPage } from "@/components/public-page";

export const metadata = { title: "Termos de uso" };

export default function TermsPage() {
  return (
    <PublicPage title="Termos de uso" updated="6 de outubro de 2026">
      <div className="notice notice-warn mb-4">Versão de teste (V1), em validação com famílias. Pode mudar sem aviso.</div>
      <h2>O que o Caminho Azul é</h2>
      <p>Uma ferramenta de organização para famílias de crianças autistas: agenda, diário, rotinas visuais, informações de saúde, guia de direitos e relatórios.</p>

      <h2>O que o Caminho Azul não é</h2>
      <ul>
        <li><strong>Não faz diagnóstico</strong> e não confirma nem descarta autismo. A lista de sinais de alerta serve apenas para orientar uma conversa com o pediatra.</li>
        <li><strong>Não indica, ajusta nem suspende medicação.</strong> O registro de remédios serve só para lembrar o que foi prescrito por profissional.</li>
        <li><strong>Não substitui</strong> médicos, terapeutas, advogados ou a Defensoria Pública. O guia de direitos é informativo e as regras podem mudar.</li>
        <li><strong>Não é serviço de emergência.</strong> Em risco imediato ligue 192 (SAMU) ou 193 (Bombeiros). Para apoio emocional, 188 (CVV, 24 horas).</li>
      </ul>

      <h2>Sua conta</h2>
      <p>Você é responsável por manter sua senha e seu código de recuperação em segurança e por quem você convida para a família. Quem cria a família é a pessoa responsável principal e pode remover pessoas a qualquer momento.</p>

      <h2>Conteúdo que você registra</h2>
      <p>Os registros são seus. Você pode exportar ou apagar quando quiser. Não use o app para guardar dados de crianças das quais você não é responsável ou não tem autorização.</p>

      <h2>Disponibilidade</h2>
      <p>Nesta fase de teste o serviço é gratuito, pode ficar fora do ar e receber mudanças. Recomendamos baixar uma cópia dos dados de tempos em tempos (Mais → Segurança e privacidade).</p>
    </PublicPage>
  );
}
