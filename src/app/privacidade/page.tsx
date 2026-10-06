import { PublicPage } from "@/components/public-page";

export const metadata = { title: "Política de privacidade" };

export default function PrivacyPage() {
  return (
    <PublicPage title="Política de privacidade" updated="6 de outubro de 2026">
      <div className="notice notice-warn mb-4">
        Versão de teste (V1). Este texto deve ser revisado por profissional jurídico antes do lançamento público.
      </div>
      <p>
        O Caminho Azul ajuda famílias a organizar o cuidado de crianças autistas. Tratamos dados pessoais de
        crianças e dados de saúde, que a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018) considera
        <strong> dados sensíveis</strong>. Por isso seguimos regras mais rígidas, explicadas abaixo em linguagem simples.
      </p>

      <h2>1. Quais dados guardamos</h2>
      <ul>
        <li><strong>Da sua conta:</strong> nome, e-mail, senha (guardada só como código irreversível), histórico de acessos (data, IP e aparelho) para sua segurança.</li>
        <li><strong>Da criança:</strong> nome, data de nascimento, informações de diagnóstico, ficha de cuidados, agenda, diário (humor, crises, sono, alimentação), medicações prescritas, documentos e perguntas para consultas.</li>
        <li><strong>Do seu bem-estar:</strong> os check-ins de autocuidado são pessoais e não aparecem para mais ninguém da família.</li>
      </ul>

      <h2>2. Para que usamos</h2>
      <p>Somente para o funcionamento do app: mostrar a rotina, gerar relatórios para a equipe de saúde e permitir que as pessoas que você convidar acompanhem o cuidado. Não vendemos dados, não fazemos publicidade com eles e não usamos para treinar inteligência artificial.</p>

      <h2>3. Base legal e consentimento</h2>
      <p>
        Dados de crianças são tratados com o <strong>consentimento específico e em destaque de um dos pais ou
        responsável legal</strong> (art. 14 da LGPD), dado no cadastro. Dados de saúde são tratados para a
        proteção da saúde e da vida da criança, por escolha da família, com consentimento (art. 11).
        Você pode retirar o consentimento a qualquer momento excluindo a conta.
      </p>

      <h2>4. Como protegemos</h2>
      <ul>
        <li>Conexão sempre criptografada (HTTPS).</li>
        <li>Anotações, ficha da criança e dados de saúde em texto livre são <strong>criptografados no banco</strong> (AES-256).</li>
        <li>Senha com hash bcrypt, bloqueio após tentativas erradas, verificação em duas etapas opcional e código de recuperação.</li>
        <li>Cada pessoa convidada tem um papel (editar ou só visualizar) e todo acesso é conferido no servidor.</li>
        <li>Registro de quem criou ou alterou informações dentro da família.</li>
      </ul>

      <h2>5. Compartilhamento</h2>
      <p>
        Os dados só são vistos por quem você convidar para a família e por quem receber um link de relatório
        que você criar (com prazo de validade e que pode ser cancelado a qualquer momento).
        A infraestrutura usa fornecedores de nuvem (hospedagem e banco de dados) que tratam os dados apenas
        para nos prestar o serviço.
      </p>
      <p>
        <strong>Inteligência artificial (opcional):</strong> o resumo automático de relatórios só funciona se
        você ativar o consentimento específico em Segurança e privacidade. Nesse caso enviamos ao provedor de
        IA um resumo do período <strong>sem o nome da criança</strong>, apenas para gerar o texto. Você pode
        desativar quando quiser.
      </p>

      <h2>6. Seus direitos</h2>
      <p>Pelo app você pode, a qualquer momento: ver e corrigir seus dados, <strong>baixar uma cópia completa</strong> (portabilidade) e <strong>excluir sua conta</strong> e os dados da família de que você é responsável principal. Também pode pedir informações sobre o tratamento pelo contato abaixo.</p>

      <h2>7. Por quanto tempo guardamos</h2>
      <p>Enquanto a conta existir. Ao excluir, os dados são apagados do banco de dados principal. Registros de acesso podem ser mantidos por até 6 meses, como exige o Marco Civil da Internet.</p>

      <h2>8. Contato</h2>
      <p>Encarregado de dados (DPO): a definir antes do lançamento público. Durante o teste, fale com quem enviou o convite para você.</p>
    </PublicPage>
  );
}
