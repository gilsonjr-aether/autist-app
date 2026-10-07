import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { encrypt } from "@/lib/crypto";
import { parseLocalDate } from "@/lib/dates";

/*
 * Smoke test das páginas de Direitos, Aprender e Sinais: executa a página
 * (Server Component) com banco e acesso simulados. Confere escopo por
 * criança, textos decifrados, o que VIEWER não vê e os estados vazios.
 */

await vi.hoisted(async () => {
  const React = await import("react");
  (globalThis as unknown as { React: typeof React }).React = React;
});

const m = vi.hoisted(() => {
  const ctx = {
    user: { id: "u1", name: "Ana Souza" },
    family: { id: "fam1", name: "Família", calendarToken: "x" },
    role: "OWNER",
    canEdit: true,
    isOwner: true,
    families: [],
  };
  const baseChild = {
    id: "child1",
    familyId: "fam1",
    name: "Theo Souza",
    nickname: "Theo",
    birthDate: null as Date | null,
    emoji: "🧩",
    color: "#3b82a0",
    diagnosisStatus: "DIAGNOSTICADO",
    diagnosisDate: null,
    supportLevel: null,
    communication: "VERBAL",
    school: "EMEI Sol",
    schoolGrade: "Infantil 4",
    likes: null as string | null,
    dislikes: null as string | null,
    sensory: null,
    calming: null as string | null,
    communicationTips: null,
    allergies: null,
    healthNotes: null,
    healthPlan: null as string | null,
    createdAt: new Date(),
    updatedAt: new Date(),
    archivedAt: null,
  };
  return {
    ctx,
    baseChild,
    state: { child: { ...baseChild } as typeof baseChild | null },
    prisma: {
      rightProgress: {
        findMany: vi.fn(async (_a?: unknown) => [] as { rightKey: string; status: string }[]),
        findUnique: vi.fn(async (_a?: unknown) => null as unknown),
      },
    },
  };
});

vi.mock("@/lib/access", () => ({
  requireFamily: vi.fn(async () => m.ctx),
  getActiveChild: vi.fn(async () => m.state.child),
}));
vi.mock("@/lib/db", () => ({ prisma: m.prisma }));
vi.mock("@/actions/direitos", () => ({ saveRightProgress: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((u: string) => {
    throw new Error(`redirect:${u}`);
  }),
  notFound: vi.fn(() => {
    throw new Error("notFound");
  }),
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/",
}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import RightsPage from "@/app/(app)/direitos/page";
import RightPage from "@/app/(app)/direitos/[key]/page";
import LettersPage from "@/app/(app)/direitos/modelos/page";
import LetterPage from "@/app/(app)/direitos/modelos/[key]/page";
import LearnPage from "@/app/(app)/aprender/page";
import ArticlePage from "@/app/(app)/aprender/[slug]/page";
import SignsPage from "@/app/(app)/sinais/page";
import { REVIEW_NOTE } from "./types";

const render = async (p: Promise<ReactElement>) => renderToStaticMarkup(await p);
const sp = <T,>(v: T) => Promise.resolve(v);

beforeEach(() => {
  vi.clearAllMocks();
  m.ctx.role = "OWNER";
  m.ctx.canEdit = true;
  m.ctx.isOwner = true;
  m.state.child = { ...m.baseChild };
  m.prisma.rightProgress.findMany.mockResolvedValue([]);
  m.prisma.rightProgress.findUnique.mockResolvedValue(null);
});

function asViewer() {
  m.ctx.role = "VIEWER";
  m.ctx.canEdit = false;
  m.ctx.isOwner = false;
}

describe("/direitos", () => {
  it("lista os 15 guias com o progresso da criança ativa", async () => {
    m.prisma.rightProgress.findMany.mockResolvedValue([
      { rightKey: "ciptea", status: "CONCLUIDO" },
      { rightKey: "bpc-loas", status: "EM_ANDAMENTO" },
      { rightKey: "plano-de-saude", status: "EM_ANDAMENTO" },
    ]);
    const html = await render(RightsPage());
    expect(m.prisma.rightProgress.findMany).toHaveBeenCalledWith({
      where: { childId: "child1" },
      select: { rightKey: true, status: true },
    });
    expect(html).toContain("Acompanhamento de Theo");
    expect(html).toContain("3 de 15 em andamento ou conseguidos");
    expect(html).toContain('href="/direitos/ciptea"');
    expect(html).toContain('href="/direitos/saude-mental-apoio-familia"');
    expect(html).toContain("Conseguimos");
    expect(html).toContain('href="/direitos/modelos"');
    expect(html).toContain("atende de graça quem não pode pagar advogado");
    expect(html).toContain(REVIEW_NOTE);
  });

  it("sem acompanhamento: explica para que serve", async () => {
    const html = await render(RightsPage());
    expect(html).toContain("Nenhum dos 15 direitos em andamento ainda");
    expect(html).toContain("marque a situação do pedido");
  });

  it("sem criança: guias abertos e convite para cadastrar", async () => {
    m.state.child = null;
    const html = await render(RightsPage());
    expect(m.prisma.rightProgress.findMany).not.toHaveBeenCalled();
    expect(html).toContain('href="/crianca/nova"');
    expect(html).toContain('href="/direitos/bpc-loas"');
  });
});

describe("/direitos/[key]", () => {
  it("guia completo + formulário com anotações decifradas e escopo pela criança", async () => {
    m.prisma.rightProgress.findUnique.mockResolvedValue({
      status: "EM_ANDAMENTO",
      protocol: "PROT-77",
      notes: encrypt("perícia marcada"),
      updatedAt: new Date("2026-10-01T15:00:00Z"),
    });
    const html = await render(RightPage({ params: sp({ key: "bpc-loas" }) }));
    expect(m.prisma.rightProgress.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { childId_rightKey: { childId: "child1", rightKey: "bpc-loas" } } })
    );
    expect(html).toContain("BPC/LOAS");
    expect(html).toContain("Quem tem direito");
    expect(html).toContain("Passo a passo");
    expect(html).toContain("Documentos para separar");
    expect(html).toContain("Onde pedir");
    expect(html).toContain("Se negarem");
    expect(html).toContain("Base legal");
    expect(html).toContain("Lei nº 8.742/1993");
    expect(html).toContain("PROT-77");
    expect(html).toContain(">perícia marcada</textarea>");
    expect(html).toContain("Salvar acompanhamento");
    expect(html).toContain("01/10/2026");
    expect(html).toContain(REVIEW_NOTE);
    expect(html).toContain('href="https://www.planalto.gov.br/ccivil_03/leis/l8742.htm"');
  });

  it("mostra os modelos ligados ao direito", async () => {
    const html = await render(RightPage({ params: sp({ key: "plano-de-saude" }) }));
    expect(html).toContain('href="/direitos/modelos/requerimento-plano-terapias"');
    expect(html).toContain('href="/direitos/modelos/negativa-plano-por-escrito"');
    expect(html).toContain("0800 701 9656");
  });

  it("VIEWER vê a situação, mas não o formulário, o protocolo nem as anotações", async () => {
    asViewer();
    m.prisma.rightProgress.findUnique.mockResolvedValue({
      status: "NEGADO",
      protocol: "PROT-77",
      notes: encrypt("segredo da família"),
      updatedAt: new Date(),
    });
    const html = await render(RightPage({ params: sp({ key: "bpc-loas" }) }));
    expect(html).toContain("Negado / recorrer");
    expect(html).not.toContain("Salvar acompanhamento");
    expect(html).not.toContain("PROT-77");
    expect(html).not.toContain("segredo da família");
    expect(html).not.toContain('href="/crianca/nova"');
  });

  it("chave inexistente: 404", async () => {
    await expect(render(RightPage({ params: sp({ key: "nao-existe" }) }))).rejects.toThrow("notFound");
  });
});

describe("/direitos/modelos", () => {
  it("lista os 5 modelos", async () => {
    const html = await render(LettersPage());
    for (const k of ["escola-pei-apoio", "requerimento-plano-terapias", "negativa-plano-por-escrito", "carta-apresentacao-escola", "atendimento-prioritario-saude"]) {
      expect(html).toContain(`href="/direitos/modelos/${k}"`);
    }
    expect(html).toContain("dados de <strong>Theo</strong>");
    expect(html).toContain("Defensoria Pública");
  });

  it("modelo vem preenchido com a ficha decifrada e avisa para revisar", async () => {
    m.state.child = { ...m.baseChild, calming: encrypt("abafador azul"), dislikes: encrypt("secador"), birthDate: parseLocalDate("2021-03-15") };
    const html = await render(LetterPage({ params: sp({ key: "carta-apresentacao-escola" }) }));
    expect(html).toContain("Theo Souza");
    expect(html).toContain("abafador azul");
    expect(html).toContain("secador");
    expect(html).toContain("Ana Souza");
    expect(html).toContain("__________ (cidade)");
    expect(html).toContain("Modelo de apoio: revise antes de enviar");
    expect(html).toContain("Copiar");
    expect(html).toContain("Imprimir");
    expect(html).toContain("do que gosta"); // aviso do que falta na ficha
  });

  it("VIEWER recebe o modelo sem dados da criança", async () => {
    asViewer();
    m.state.child = { ...m.baseChild, calming: encrypt("abafador azul") };
    const html = await render(LetterPage({ params: sp({ key: "carta-apresentacao-escola" }) }));
    expect(html).not.toContain("Theo Souza");
    expect(html).not.toContain("abafador azul");
    expect(html).toContain("Modelo sem dados da criança");
  });

  it("modelo inexistente: 404", async () => {
    await expect(render(LetterPage({ params: sp({ key: "x" }) }))).rejects.toThrow("notFound");
  });
});

describe("/aprender", () => {
  it("lista os 10 textos e busca pelo título", async () => {
    const all = await render(LearnPage({ searchParams: sp({}) }));
    expect(all.match(/href="\/aprender\/[a-z-]+"/g)?.length).toBe(10);
    expect(all).toContain("Conteúdo educativo — revisão profissional pendente");

    const found = await render(LearnPage({ searchParams: sp({ q: "sono" }) }));
    expect(found).toContain('href="/aprender/sono-habitos-que-ajudam"');
    expect(found).toContain("1 texto encontrado para “sono”");
    expect(found.match(/href="\/aprender\/[a-z-]+"/g)?.length).toBe(1);

    const none = await render(LearnPage({ searchParams: sp({ q: ["<b>zzz</b>", "x"] }) }));
    expect(none).toContain("Nenhum texto com “&lt;b&gt;zzz&lt;/b&gt;” no título.");
    expect(none).not.toContain("<b>zzz</b>");
  });

  it("artigo com blocos, quando procurar ajuda, fontes e aviso", async () => {
    const html = await render(ArticlePage({ params: sp({ slug: "rotina-e-transicoes" }) }));
    expect(html).toContain('class="card p-5 sm:p-6 prose-ca"');
    expect(html).toContain("Quando procurar ajuda");
    expect(html).toContain("Fontes");
    expect(html).toContain("Conteúdo educativo — revisão profissional pendente");
    expect(html).toContain('href="/rotinas"');
    expect(html).toContain("Leia também");
    expect(html).toContain("não faz diagnóstico");
  });

  it("artigo inexistente: 404", async () => {
    await expect(render(ArticlePage({ params: sp({ slug: "nada" }) }))).rejects.toThrow("notFound");
  });
});

describe("/sinais", () => {
  it("sem criança: abre na primeira faixa, com próximos passos e orientação", async () => {
    m.state.child = null;
    const html = await render(SignsPage());
    expect(html).toContain("Sinais por volta de 6 a 12 meses");
    expect(html).toContain("Próximos passos para a avaliação");
    expect(html).toContain("Marcar sinais não confirma nem descarta autismo");
    expect(html).toContain("Criança: ____________________");
    expect(html).toContain("não faz diagnóstico");
  });

  it("pré-seleciona a faixa pela idade e destaca os próximos passos na suspeita", async () => {
    const birth = new Date(Date.now() - 20 * 30.5 * 24 * 60 * 60 * 1000); // ~20 meses
    m.state.child = { ...m.baseChild, birthDate: birth, diagnosisStatus: "SUSPEITA" };
    const html = await render(SignsPage());
    expect(html).toContain("Sinais por volta de 18 a 24 meses");
    expect(html).toContain("Mostrando a faixa de Theo");
    expect(html).toContain("com suspeita de autismo");
    expect(html.indexOf("Próximos passos para a avaliação")).toBeLessThan(html.indexOf("Lista de sinais"));
    expect(html).toContain("Você não precisa ter certeza de nada");
  });

  it("criança com diagnóstico: aponta para os primeiros passos", async () => {
    const html = await render(SignsPage());
    expect(html).toContain('href="/aprender/primeiros-passos-depois-do-diagnostico"');
    expect(html.indexOf("Próximos passos para a avaliação")).toBeGreaterThan(html.indexOf("Lista de sinais"));
  });
});
