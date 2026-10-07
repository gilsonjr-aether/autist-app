import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

/*
 * Render dos componentes de Cuidar de mim (sem banco): campos que a action
 * lê, resumo, histórico acessível, cartão de apoio, linha de crise, pedido
 * de ajuda e respiração.
 */

await vi.hoisted(async () => {
  const React = await import("react");
  (globalThis as unknown as { React: typeof React }).React = React;
});
vi.mock("@/lib/db", () => ({ prisma: {} }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { CheckinForm } from "@/components/cuidar/checkin-form";
import { CheckinSummary } from "@/components/cuidar/checkin-summary";
import { HistoryChart } from "@/components/cuidar/history-chart";
import { SupportCard } from "@/components/cuidar/support-card";
import { CrisisLine } from "@/components/cuidar/crisis-line";
import { HelpRequest } from "@/components/cuidar/help-request";
import { Breathing } from "@/components/cuidar/breathing";
import { Grounding } from "@/components/cuidar/grounding";
import { historyDays } from "./selfcare";
import { parseLocalDateTime } from "./dates";

const names = (html: string) => [...html.matchAll(/name="([^"]+)"/g)].map((m) => m[1]);

describe("check-in", () => {
  it("formulário tem as 4 perguntas com 5 opções e o campo de texto", () => {
    const html = renderToStaticMarkup(h(CheckinForm, {}));
    const n = names(html);
    for (const f of ["energy", "stress", "sleep", "support"]) expect(n.filter((x) => x === f)).toHaveLength(5);
    expect(n).toContain("note");
    expect(html).toContain("Como está sua energia hoje?");
    expect(html).toContain("(opcional)");
    // apoio é opcional: só as 3 primeiras perguntas têm required
    expect(html.match(/required=""/g)).toHaveLength(3);
    expect(html).toContain("Guardar meu check-in");
  });

  it("refazer vem preenchido", () => {
    const html = renderToStaticMarkup(
      h(CheckinForm, { initial: { energy: 2, stress: 5, sleep: 3, support: null, note: "cansada" }, redo: true })
    );
    expect(html).toMatch(/name="energy" checked="" value="2"/);
    expect(html).toMatch(/name="stress" checked="" value="5"/);
    expect(html).not.toMatch(/name="support" checked=""/);
    expect(html).toContain("cansada");
    expect(html).toContain("Atualizar meu check-in");
    expect(html).toMatch(/<details[^>]*open=""/);
  });

  it("resumo mostra as respostas e o refazer", () => {
    const html = renderToStaticMarkup(
      h(CheckinSummary, {
        checkin: { energy: 1, stress: 5, sleep: 4, support: null, note: "Desabafo" },
        at: parseLocalDateTime("2026-10-07", "08:30"),
      })
    );
    expect(html).toContain("Esgotada");
    expect(html).toContain("No limite");
    expect(html).not.toContain("Apoio"); // não respondeu
    expect(html).toContain("Desabafo");
    expect(html).toContain("às 08:30");
    expect(html).toContain("/cuidar?refazer=1");
  });
});

describe("histórico", () => {
  it("14 dias com tabela para leitor de tela", () => {
    const now = parseLocalDateTime("2026-10-07", "12:00");
    const days = historyDays(
      [{ createdAt: parseLocalDateTime("2026-10-07", "08:00"), energy: 4, stress: 2, sleep: 5, support: 4 }],
      14,
      now
    );
    const html = renderToStaticMarkup(h(HistoryChart, { days }));
    expect(html).toContain("Seus check-ins dos últimos 14 dias");
    expect(html.match(/<tr>/g)).toHaveLength(15); // cabeçalho + 14 dias
    expect(html.match(/sem check-in<\/td>/g)).toHaveLength(13);
    expect(html).toContain("Hoje");
    expect(html).toContain("Bastante");
  });
});

describe("apoio e crise", () => {
  it("cartão gentil com CVV, CAPS/UBS, grupos e rede", () => {
    const html = renderToStaticMarkup(h(SupportCard));
    expect(html).toContain("Você tem carregado muito. Não precisa dar conta de tudo sozinha.");
    expect(html).toContain('href="tel:188"');
    expect(html).toContain("cvv.org.br");
    expect(html).toContain("CAPS e UBS");
    expect(html).toContain("Grupos de apoio de mães");
    expect(html).toContain('href="#pedir-ajuda"');
  });

  it("linha de crise com 188 e 192", () => {
    const html = renderToStaticMarkup(h(CrisisLine));
    expect(html).toContain("Em crise ou risco?");
    expect(html).toContain('href="tel:188"');
    expect(html).toContain('href="tel:192"');
  });
});

describe("pedir ajuda", () => {
  it("abre o WhatsApp da primeira pessoa da rede com a mensagem pronta", () => {
    const html = renderToStaticMarkup(
      h(HelpRequest, {
        contacts: [{ id: "c1", name: "Paula Souza", waPhone: "5511987654321", kindLabel: "Rede de apoio" }],
        childName: "Theo",
      })
    );
    expect(html).toContain("https://wa.me/5511987654321?text=");
    expect(html).toContain("Ficar com a criança 1 hora");
    expect(html).toContain("Escolher no WhatsApp");
    expect(html).toContain("Abrir conversa com Paula");
    expect(html).toContain("ficar com Theo por 1 hora");
  });

  it("sem rede cadastrada, escolhe o contato dentro do WhatsApp", () => {
    const html = renderToStaticMarkup(h(HelpRequest, { contacts: [], childName: null }));
    expect(html).toContain("https://wa.me/?text=");
    expect(html).toContain("Abrir no WhatsApp");
  });
});

describe("respirar", () => {
  it("começa parado, com botão grande", () => {
    const html = renderToStaticMarkup(h(Breathing));
    expect(html).toContain("Começar");
    expect(html).toContain("inspire 4s, segure 4s, solte o ar 6s");
    expect(html).toContain('aria-live="polite"');
  });

  it("aterramento 5-4-3-2-1", () => {
    const html = renderToStaticMarkup(h(Grounding));
    expect(html).toContain("5 coisas que você vê");
    expect(html).toContain("1 gosto na boca");
  });
});
