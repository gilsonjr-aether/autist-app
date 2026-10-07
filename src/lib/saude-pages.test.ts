import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { encrypt } from "./crypto";
import { addDays, parseLocalDate, parseLocalDateTime, toLocalDateInput, todayKey } from "./dates";

/*
 * Smoke test das páginas de Criança e Saúde: executa a página (Server
 * Component) com banco e acesso simulados e renderiza o resultado.
 * Confere textos decifrados, estados vazios e o que VIEWER não vê.
 */

await vi.hoisted(async () => {
  const React = await import("react");
  (globalThis as unknown as { React: typeof React }).React = React;
});

const m = vi.hoisted(() => {
  const ctx = {
    user: { id: "u1", name: "Ana" },
    family: { id: "fam1", name: "Família", calendarToken: "x" },
    role: "OWNER",
    canEdit: true,
    isOwner: true,
    families: [],
  };
  const child = {
    id: "child1",
    familyId: "fam1",
    name: "Theo Souza",
    nickname: "Theo",
    birthDate: null as Date | null,
    emoji: "🧩",
    color: "#3b82a0",
    diagnosisStatus: "DIAGNOSTICADO",
    diagnosisDate: null,
    supportLevel: "NIVEL_1",
    communication: "POUCO_VERBAL",
    school: "EMEI Sol",
    schoolGrade: "Infantil 4",
    likes: null as string | null,
    dislikes: null as string | null,
    sensory: null,
    calming: null as string | null,
    communicationTips: null,
    allergies: null as string | null,
    healthNotes: null,
    healthPlan: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    archivedAt: null,
  };
  const fn = () => vi.fn(async (_args?: { where?: unknown }) => [] as unknown[]);
  return {
    ctx,
    child,
    prisma: {
      medication: { findMany: fn(), findFirst: vi.fn() },
      medicationDose: { findMany: fn() },
      childDocument: { findMany: fn(), findFirst: vi.fn() },
      contact: { findMany: fn(), findFirst: vi.fn() },
      question: { findMany: fn(), count: vi.fn(async () => 0) },
      membership: { findMany: fn() },
      child: { findMany: fn(), findFirst: vi.fn() },
    },
  };
});

vi.mock("@/lib/access", () => ({
  requireActiveChild: vi.fn(async () => ({ ctx: m.ctx, child: m.child })),
  requireFamily: vi.fn(async () => m.ctx),
  getChildren: vi.fn(async () => [m.child]),
}));
vi.mock("@/lib/db", () => ({ prisma: m.prisma }));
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

import ChildPage from "@/app/(app)/crianca/page";
import EditChildPage from "@/app/(app)/crianca/editar/page";
import NewChildPage from "@/app/(app)/crianca/nova/page";
import CardPage from "@/app/(app)/crianca/cartao/page";
import HealthPage from "@/app/(app)/saude/page";
import MedicationsPage from "@/app/(app)/saude/medicacoes/page";
import MedicationPage from "@/app/(app)/saude/medicacoes/[id]/page";
import DocumentsPage from "@/app/(app)/saude/documentos/page";
import TeamPage from "@/app/(app)/saude/equipe/page";
import QuestionsPage from "@/app/(app)/saude/perguntas/page";

const render = async (p: Promise<ReactElement>) => renderToStaticMarkup(await p);
const sp = <T,>(v: T) => Promise.resolve(v);

const today = todayKey();
const med = {
  id: "med1",
  childId: "child1",
  name: "Remédio X",
  dosage: "5 mg",
  times: ["08:00", "20:00"],
  prescriber: "Dra. Bia",
  startDate: parseLocalDate(toLocalDateInput(addDays(new Date(), -10))),
  endDate: null,
  notes: encrypt("depois do café"),
  active: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

beforeEach(() => {
  vi.clearAllMocks();
  m.ctx.role = "OWNER";
  m.ctx.canEdit = true;
  m.ctx.isOwner = true;
  m.child.likes = null;
  m.child.allergies = null;
  m.child.calming = null;
  m.child.birthDate = null;
});

function asViewer() {
  m.ctx.role = "VIEWER";
  m.ctx.canEdit = false;
  m.ctx.isOwner = false;
}

describe("criança", () => {
  it("ficha decifra os textos e convida a preencher o que falta", async () => {
    m.child.likes = encrypt("trens e dinossauros");
    m.child.birthDate = parseLocalDateTime("2021-03-15");
    const html = await render(ChildPage({ searchParams: sp({}) }));
    expect(html).toContain("trens e dinossauros");
    expect(html).not.toContain("v1:");
    expect(html).toContain("Fala poucas palavras");
    expect(html).toContain("EMEI Sol · Infantil 4");
    expect(html).toContain("Editar ficha");
    expect(html).toContain('href="/crianca/editar#f-dislikes"');
  });

  it("VIEWER não vê editar nem adicionar", async () => {
    asViewer();
    const html = await render(ChildPage({ searchParams: sp({}) }));
    expect(html).not.toContain("Editar ficha");
    expect(html).not.toContain("Adicionar outra criança");
    expect(html).toContain("Cartão de apresentação");
    const edit = await render(EditChildPage());
    expect(edit).toContain("somente de leitura");
  });

  it("editar mostra arquivar só para OWNER", async () => {
    const owner = await render(EditChildPage());
    expect(owner).toContain("Arquivar Theo");
    m.ctx.isOwner = false;
    m.ctx.role = "EDITOR";
    const editor = await render(EditChildPage());
    expect(editor).not.toContain("Arquivar Theo");
  });

  it("cadastrar outra criança", async () => {
    const html = await render(NewChildPage({ searchParams: sp({}) }));
    expect(html).toContain("Cadastrar outra criança");
  });

  it("cartão respeita ?sem= e mostra contatos de emergência", async () => {
    m.child.likes = encrypt("trens");
    m.child.allergies = encrypt("dipirona");
    m.child.calming = encrypt("abafador");
    m.prisma.contact.findMany.mockResolvedValueOnce([
      { id: "k1", name: "Vó Lia", kind: "REDE_APOIO", phone: "(11) 98765-4321", isEmergency: true },
      { id: "k2", name: "Dr. Caio", kind: "NEUROPEDIATRA", phone: "(11) 3333-4444", isEmergency: true },
    ]);
    const html = await render(CardPage({ searchParams: sp({ sem: "alergias" }) }));
    expect(html).toContain("Oi! Eu sou Theo 🧩");
    expect(html).toContain("Eu falo poucas palavras.");
    expect(html).toContain("trens");
    expect(html).toContain("abafador");
    expect(html).not.toContain("dipirona");
    expect(html).toContain("Responsável");
    expect(html).toContain('href="tel:+5511987654321"');
    expect(m.prisma.contact.findMany.mock.calls[0][0]?.where).toMatchObject({ familyId: "fam1", isEmergency: true });
  });
});

describe("saúde", () => {
  it("painel vazio convida a cadastrar", async () => {
    const html = await render(HealthPage());
    expect(html).toContain("Cadastrar remédio prescrito");
    expect(html).toContain("não substitui a equipe de saúde");
  });

  it("painel lista os remédios de hoje com botões para quem edita", async () => {
    m.prisma.medication.findMany.mockResolvedValue([med]);
    m.prisma.medicationDose.findMany.mockResolvedValue([
      { medicationId: "med1", scheduledAt: parseLocalDateTime(today, "08:00"), status: "DADA", givenAt: new Date(), authorId: "u1" },
    ]);
    const html = await render(HealthPage());
    expect(html).toContain("Remédio X");
    expect(html).toContain("1 de 2 marcadas");
    expect(html).toContain('value="PULADA"');
    expect(html).toContain("Desfazer");
    asViewer();
    const viewer = await render(HealthPage());
    expect(viewer).not.toContain('value="PULADA"');
    expect(viewer).not.toContain("Desfazer");
    m.prisma.medication.findMany.mockResolvedValue([]);
    m.prisma.medicationDose.findMany.mockResolvedValue([]);
  });

  it("medicações: aviso fixo, adesão e detalhes", async () => {
    m.prisma.medication.findMany.mockResolvedValueOnce([med]);
    const list = await render(MedicationsPage({ searchParams: sp({}) }));
    expect(list).toContain("Registre só o que foi prescrito por profissional. O app não indica, ajusta nem suspende remédios.");
    expect(list).toContain("Últimos 7 dias");
    m.prisma.medication.findFirst.mockResolvedValueOnce(med);
    const detail = await render(MedicationPage({ params: sp({ id: "med1" }), searchParams: sp({}) }));
    expect(detail).toContain("depois do café");
    expect(detail).toContain("Histórico recente");
    expect(detail).toContain("Encerrar");
    expect(m.prisma.medication.findFirst.mock.calls[0][0].where).toEqual({ id: "med1", childId: "child1" });
  });

  it("remédio de outra criança dá 404", async () => {
    m.prisma.medication.findFirst.mockResolvedValueOnce(null);
    await expect(MedicationPage({ params: sp({ id: "medX" }), searchParams: sp({}) })).rejects.toThrow("notFound");
  });

  it("documentos: dica, checklist e status", async () => {
    m.prisma.childDocument.findMany.mockResolvedValueOnce([
      { id: "d1", childId: "child1", kind: "LAUDO", title: "Laudo neuro", issuer: null, issuedAt: null, expiresAt: parseLocalDate("2020-01-01"), location: "pasta azul", notes: null, createdAt: new Date(), updatedAt: new Date() },
    ]);
    const html = await render(DocumentsPage({ searchParams: sp({}) }));
    expect(html).toContain("CIPTEA, BPC, plano de saúde e escola");
    expect(html).toContain("Laudo neuro");
    expect(html).toContain("Vencido");
    expect(html).toContain("pasta azul");
  });

  it("equipe: agrupada, com WhatsApp e ligar", async () => {
    m.prisma.contact.findMany.mockResolvedValueOnce([
      { id: "k1", familyId: "fam1", childId: null, name: "Ana", kind: "FONO", phone: "(11) 98765-4321", email: "ana@x.com", address: null, notes: encrypt("terças"), isEmergency: false, createdAt: new Date(), updatedAt: new Date() },
    ]);
    const html = await render(TeamPage({ searchParams: sp({}) }));
    expect(html).toContain("Fonoaudiólogo(a)");
    expect(html).toContain('href="https://wa.me/5511987654321"');
    expect(html).toContain('href="mailto:ana@x.com"');
    expect(html).toContain("terças");
  });

  it("perguntas: pendentes e respondidas decifradas", async () => {
    m.prisma.question.findMany.mockResolvedValueOnce([
      { id: "q1", childId: "child1", text: encrypt("Pode tomar com leite?"), forKind: "NEUROPEDIATRA", answer: null, answeredAt: null, createdAt: new Date() },
      { id: "q2", childId: "child1", text: encrypt("E o sono?"), forKind: null, answer: encrypt("Melhorar a rotina"), answeredAt: new Date(), createdAt: new Date() },
    ]);
    const html = await render(QuestionsPage({ searchParams: sp({}) }));
    expect(html).toContain("Pode tomar com leite?");
    expect(html).toContain("Melhorar a rotina");
    expect(html).toContain("Imprimir");
    expect(html).toContain("Marcar como respondida");
  });
});
