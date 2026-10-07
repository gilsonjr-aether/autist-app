import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/*
 * Resumo do relatório com IA (opcional). Só é usado quando:
 *   1. ANTHROPIC_API_KEY está definida no servidor;
 *   2. quem pede é a responsável principal da família (OWNER) e ativou o
 *      consentimento separado (User.aiConsent).
 * O texto enviado já sai sem nomes (ver buildAiPayload/makeNameScrubber em
 * report-utils.ts) e a resposta NÃO é gravada no banco.
 */

export const AI_MODEL = "claude-opus-5-5";

/** Tempo máximo de espera pela resposta (a página permite 60 s no total). */
const AI_TIMEOUT_MS = 50_000;

export function isAiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

export const AI_SYSTEM_PROMPT = `Você ajuda uma família a preparar a conversa com a equipe de saúde (médicos e terapeutas) de uma criança autista. Você recebe números e registros de um diário que a própria família preencheu num aplicativo. Os nomes das pessoas foram removidos.

Escreva, em português do Brasil, um resumo desses registros para a família levar à consulta.

Regras:
- Descreva padrões com cautela, como associações nos registros ("os registros sugerem", "apareceu com frequência"), nunca como causa.
- Nunca faça diagnóstico nem levante hipóteses diagnósticas.
- Nunca sugira, ajuste, avalie ou comente remédios, doses ou tratamentos.
- Não prometa resultados nem faça previsões sobre a evolução da criança.
- Tom acolhedor e objetivo, sem culpa e sem jargão médico. Frases curtas.
- Use apenas o que está nos dados. Se algo não foi registrado, não invente; se há poucos registros, diga isso com gentileza.
- Chame a criança de "a criança". Não tente adivinhar nomes.

Estrutura, com títulos curtos em linhas começando com "## " e listas com "- " quando ajudar:
## Visão geral
## Crises e possíveis gatilhos
## Sono e alimentação
## Pontos positivos
## Perguntas para levar à equipe
(na última seção, de 3 a 5 perguntas abertas que a família pode fazer, baseadas nos registros)

Use cerca de 350 palavras no total. Termine com uma frase curta lembrando que este é um resumo dos registros da família e não substitui a avaliação de profissionais.`;

export type AiSummaryResult = { ok: true; text: string } | { ok: false; error: string };

/** Gera o resumo. Nunca lança: devolve uma mensagem amigável em caso de erro. */
export async function generateReportSummary(payload: string): Promise<AiSummaryResult> {
  if (!isAiConfigured()) {
    return { ok: false, error: "O resumo com IA não está disponível neste momento." };
  }
  // Sem novas tentativas automáticas: a página tem 60 s no total, e um
  // novo clique em "Gerar resumo" é a tentativa seguinte.
  const client = new Anthropic({ timeout: AI_TIMEOUT_MS, maxRetries: 0 }); // usa ANTHROPIC_API_KEY
  try {
    const response = await client.beta.messages.create({
      model: AI_MODEL,
      max_tokens: 16000,
      // Se o modelo recusar, a própria API tenta de novo com o modelo de reserva padrão.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: AI_SYSTEM_PROMPT,
      messages: [{ role: "user", content: payload }],
    });

    if (response.stop_reason === "refusal") {
      return {
        ok: false,
        error: "O assistente não conseguiu escrever um resumo destes registros. O relatório completo continua aqui embaixo.",
      };
    }
    const text = response.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n\n")
      .trim();
    if (!text) {
      return { ok: false, error: "O assistente não devolveu nenhum texto. Tente de novo em instantes." };
    }
    return { ok: true, text };
  } catch (e) {
    // Só o tipo/código do erro vai para o log: nunca o conteúdo enviado.
    if (e instanceof Anthropic.RateLimitError) {
      console.error("Resumo com IA: limite de uso da API (429).");
      return { ok: false, error: "Muita gente usando o resumo agora. Espere um minutinho e tente de novo." };
    }
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      console.error(`Resumo com IA: chave da API recusada (${e.status}).`);
      return { ok: false, error: "O resumo com IA está indisponível por um problema de configuração. Avise o suporte." };
    }
    if (e instanceof Anthropic.APIConnectionTimeoutError) {
      console.error("Resumo com IA: tempo esgotado.");
      return { ok: false, error: "O resumo demorou demais para ficar pronto. Tente de novo ou escolha um período menor." };
    }
    if (e instanceof Anthropic.APIConnectionError) {
      console.error("Resumo com IA: falha de conexão.");
      return { ok: false, error: "Não conseguimos falar com o serviço de IA agora. Confira a internet e tente de novo." };
    }
    if (e instanceof Anthropic.APIError) {
      console.error(`Resumo com IA: erro da API (${e.status ?? "sem status"}).`);
      const busy = typeof e.status === "number" && e.status >= 500;
      return {
        ok: false,
        error: busy
          ? "O serviço de IA está instável neste momento. Tente de novo em alguns minutos."
          : "Não foi possível gerar o resumo agora. Tente de novo em instantes.",
      };
    }
    console.error("Resumo com IA: erro inesperado.");
    return { ok: false, error: "Não foi possível gerar o resumo agora. Tente de novo em instantes." };
  }
}
