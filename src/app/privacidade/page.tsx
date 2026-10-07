import { PublicPage } from "@/components/public-page";

export const metadata = { title: "Política de privacidade" };

export default function PrivacyPage() {
  return (
    <PublicPage title="Política de privacidade" updated="7 de outubro de 2026">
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
        <li><strong>Da sua conta:</strong> nome, e-mail, senha (guardada só como código irreversível), histórico de acessos (data, IP e aparelho) para sua segurança e o registro do que você criou ou alterou no app.</li>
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
        <li>
          Estes campos são guardados <strong>criptografados no banco</strong> (AES-256): a ficha da criança (do que gosta, o
          que incomoda, perfil sensorial, o que acalma, como se comunicar, alergias, observações de saúde e plano de saúde com o
          número da carteirinha); no diário, o que aconteceu antes, o que a criança fez e como terminou cada crise, e as
          anotações dos registros e das conquistas; as observações de compromissos, contatos da equipe, medicações, documentos
          e direitos; as perguntas para a consulta e as respostas; as anotações do Cuidar de mim; e o segredo da verificação
          em duas etapas.
        </li>
        <li>
          Os demais dados ficam no banco <strong>sem essa camada extra de criptografia</strong>, protegidos pelo controle de
          acesso descrito abaixo. Por exemplo: nome, data de nascimento, diagnóstico e escola da criança; título, local e
          profissional dos compromissos; nome, dose, horários e quem receitou cada medicação; tipo, título, emissor e validade
          dos documentos; nomes e telefones da equipe; humor, sono, alimentação, gatilhos e o que ajudou no diário; alimentos,
          rotinas e títulos das conquistas.
        </li>
        <li>Senha com hash bcrypt, bloqueio após tentativas erradas, verificação em duas etapas opcional e código de recuperação.</li>
        <li>Cada pessoa convidada tem um papel (editar ou só visualizar) e todo acesso é conferido no servidor.</li>
        <li>Registro de quem criou ou alterou informações dentro da família.</li>
      </ul>

      <h2>5. Compartilhamento</h2>
      <p>Os dados da família são vistos por:</p>
      <ul>
        <li>quem você convidar para a família, de acordo com o papel de cada pessoa;</li>
        <li>
          quem receber um link de relatório que alguém da família criar (com prazo de validade e que pode ser cancelado a
          qualquer momento). Os links criados por quem sai da família, é removido ou passa a só visualizar são cancelados na hora;
        </li>
        <li>
          o serviço de calendário em que alguém da família assinar a agenda (Google, Apple, Outlook etc.). Esse serviço busca
          um <strong>link secreto</strong> e guarda, nos servidores dele, o título, o horário, o local e o profissional de cada
          compromisso, com o apelido ou o primeiro nome da criança. Quem tiver o link vê a agenda sem entrar no app, por isso
          ele só aparece para quem pode registrar e editar. A pessoa responsável principal pode trocar o link em Agenda › Agenda
          no celular, e ele é trocado sozinho quando alguém que podia vê-lo sai da família, é removido ou passa a só visualizar. As
          observações dos compromissos nunca vão para o calendário.
        </li>
      </ul>
      <p>
        A infraestrutura usa fornecedores de nuvem (hospedagem e banco de dados) que tratam os dados apenas para nos prestar o
        serviço.
      </p>
      <p>
        <strong>Inteligência artificial (opcional):</strong> o resumo automático de relatórios vem desligado. Só a pessoa
        responsável principal da família pode pedir um resumo, e só depois de ativar o consentimento específico em Segurança e
        privacidade. A cada resumo, enviamos à <strong>Anthropic</strong> (empresa dos Estados Unidos que faz o assistente
        Claude):
      </p>
      <ul>
        <li>idade, situação do diagnóstico, nível de suporte e forma de comunicação da criança;</li>
        <li>os números do período: crises, humor, sono, alimentação, conquistas e registros de saúde;</li>
        <li>
          até 30 registros de crise, cada um com data, hora, dia da semana, local, intensidade, duração, gatilhos e o que
          ajudou, além de trechos (até 300 caracteres) do que aconteceu antes, do que a criança fez e de como terminou.
        </li>
      </ul>
      <p>
        <strong>Não enviamos o nome da criança nem o de outras pessoas:</strong> os nomes cadastrados no app são tirados dos
        textos antes do envio. Outros detalhes que você escreveu nos trechos de crise vão como estão. Os dados servem apenas
        para gerar o texto, e o resumo não fica salvo no app. Como os servidores da Anthropic ficam fora do Brasil, esse envio é
        uma <strong>transferência internacional de dados sensíveis</strong>, feita somente com o seu consentimento específico e
        em destaque (LGPD, art. 33, VIII). Você pode desativar quando quiser. Depois disso, nada mais é enviado.
      </p>

      <h2>6. Seus direitos</h2>
      <p>Pelo app você pode, a qualquer momento: ver e corrigir seus dados, <strong>baixar uma cópia dos seus dados</strong> (portabilidade) e <strong>excluir sua conta</strong> e os dados da família de que você é responsável principal. Também pode pedir informações sobre o tratamento pelo contato abaixo.</p>
      <p>
        A cópia traz a sua conta, os check-ins do Cuidar de mim, o histórico de acessos ainda guardado, o registro do que você
        fez no app, os convites que você criou e todos os dados de cuidado das famílias em que você registra ou edita. Ficam de
        fora, de propósito: senhas, códigos de segurança e os links secretos (convites, relatórios e calendário); e os dados de
        cuidado das famílias em que você só visualiza, que pertencem a quem cuida da criança (essas famílias aparecem só com o
        nome e o seu papel).
      </p>

      <h2>7. Por quanto tempo guardamos</h2>
      <p>Enquanto a conta existir. Ao excluir, os dados são apagados do banco de dados principal. Registros de acesso podem ser mantidos por até 6 meses, como exige o Marco Civil da Internet.</p>

      <h2>8. Contato</h2>
      <p>Encarregado de dados (DPO): a definir antes do lançamento público. Durante o teste, fale com quem enviou o convite para você.</p>
    </PublicPage>
  );
}
