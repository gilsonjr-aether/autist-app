# Caminho Azul 💙

App para mães e famílias de crianças autistas organizarem o cuidado do dia a dia:
rotina, diário, terapias, saúde, escola e direitos, num só lugar e em linguagem simples.

> **Versão V1 de teste.** Feita para validar o potencial com famílias reais. O app
> **não faz diagnóstico, não indica remédio e não substitui a equipe de saúde**.

## O que tem na V1

| Área | O que faz |
|---|---|
| **Início** | Painel do dia: humor em 1 toque, agenda de hoje, remédios do dia, rotina do momento, padrões da semana, alertas (documento vencendo, perguntas pendentes), primeiros passos e números de emergência |
| **Agenda** | Terapias, consultas e escola com repetição semanal/quinzenal/mensal, presença ("Como foi?") para provar frequência ao plano/escola, e **feed para o calendário do celular** (iPhone/Google) com lembretes |
| **Diário** | Humor, **crise no modelo ABC** (antes, durante, depois) com gatilhos e o que ajudou, sono, alimentação, saúde, conquistas e marcos; seletividade alimentar |
| **Padrões** | Gráficos e frases simples: horário das crises, gatilhos mais comuns, sono × crises, tendência |
| **Rotinas visuais** | 17 modelos prontos, editor com emojis, **modo criança em tela cheia** (passo a passo, história social, primeiro/depois), leitura em voz alta, impressão em cartões |
| **Criança** | Ficha completa (gosta, incomoda, sensorial, o que acalma, comunicação, alergias) e **cartão de apresentação** imprimível para escola/babá/terapeuta |
| **Saúde** | Remédios prescritos com registro de doses e adesão, documentos com validade (laudo, receitas, CIPTEA), equipe e contatos, perguntas para a próxima consulta |
| **Relatórios** | Relatório imprimível para a consulta, **link de leitura com validade** para a terapeuta, **resumo com IA** opcional (só com consentimento, sem o nome da criança) |
| **Direitos** | 15 guias passo a passo (CIPTEA, BPC, plano de saúde, escola, IPI…) com acompanhamento do pedido e **5 modelos de documento** preenchidos com os dados da família |
| **Aprender / Sinais** | 10 artigos práticos e checklist de sinais de alerta por idade (sem pontuação, só orienta procurar o pediatra) |
| **Cuidar de mim** | Check-in de bem-estar **só da mãe** (ninguém da família vê), apoio quando o estresse se repete, respiração guiada, pedir ajuda pelo WhatsApp |
| **Família** | Convite por link para pai, avós e terapeutas com papel (pode editar / só visualiza), atividade recente |
| **Segurança** | Senha forte, bloqueio após 5 tentativas, **verificação em duas etapas** (QR code), código de recuperação, histórico de acessos, sair de todos os aparelhos, exportar e excluir dados (LGPD) |

## Segurança e LGPD

- Sessão em cookie `httpOnly` assinado (JWT) e revogável; senhas com bcrypt.
- Limite de tentativas por e-mail e por IP, bloqueio temporário da conta.
- 2FA TOTP opcional e código de recuperação de uso único (não depende de e-mail).
- **Anotações, ficha da criança e dados de saúde criptografados no banco** (AES-256-GCM).
- Acesso sempre conferido no servidor por família e papel (dona, editora, só leitura).
- Cabeçalhos de segurança (CSP, HSTS, `frame-ancestors 'none'`).
- Exportação completa dos dados e exclusão da conta pela própria pessoa.

## Stack

Next.js 15 (App Router, Server Actions) · React 19 · TypeScript · Tailwind 4 ·
Prisma 6 + PostgreSQL (Neon) · Zod · jose + bcryptjs · Vitest · `@anthropic-ai/sdk` (opcional).
Mesmo padrão da Carteira-mo. Detalhes em [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Rodar localmente

```bash
cp .env.example .env     # DATABASE_URL, AUTH_SECRET, DATA_ENCRYPTION_KEY
npm install
npx prisma db push       # cria as tabelas
npm run dev              # http://localhost:3000
npm test                 # testes das regras
```

## Deploy (Vercel + Neon)

1. Projeto na Vercel: **caminho-azul** (time ÆTHER Company), ligado a este repositório.
2. Banco: **Storage → Create Database → Neon**, região **São Paulo (sa-east-1)**,
   conectado ao projeto. A integração cria `DATABASE_URL`.
3. Variáveis já configuradas: `AUTH_SECRET` e `DATA_ENCRYPTION_KEY`.
   **Guarde uma cópia da `DATA_ENCRYPTION_KEY`**: sem ela os textos salvos ficam ilegíveis.
4. Opcional: `ANTHROPIC_API_KEY` liga o resumo com IA nos relatórios.
5. O build (`npm run vercel-build`) roda `prisma db push` automaticamente quando há banco.
   Sem banco, o deploy sobe e mostra a tela "Quase pronto".

## Antes de abrir para o público

- Revisão jurídica da política de privacidade, termos e guias de direitos.
- Revisão por profissional de saúde dos artigos e da lista de sinais de alerta.
- Definir o encarregado de dados (DPO) e um canal de contato.
