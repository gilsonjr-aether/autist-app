import { describe, expect, it } from "vitest";
import {
  CALENDAR_CHANGED_TEXT,
  LAST_OWNER_MESSAGE,
  accessLoss,
  canLeave,
  initialOf,
  isRole,
  leaveProblem,
  ownerCount,
  removalProblem,
  revokedAccessText,
  roleChangeConfirmation,
  roleChangeProblem,
  sortMembers,
} from "./familia-rules";

const ana = { userId: "ana", role: "OWNER" };
const bia = { userId: "bia", role: "OWNER" };
const pedro = { userId: "pedro", role: "EDITOR" };
const lu = { userId: "lu", role: "VIEWER" };

describe("papéis", () => {
  it("valida papel e conta responsáveis", () => {
    expect(isRole("OWNER")).toBe(true);
    expect(isRole("ADMIN")).toBe(false);
    expect(ownerCount([ana, pedro, lu])).toBe(1);
    expect(ownerCount([ana, bia, pedro])).toBe(2);
  });

  it("não deixa a família sem responsável principal", () => {
    expect(roleChangeProblem([ana, pedro], "ana", "EDITOR")).toBe(LAST_OWNER_MESSAGE);
    expect(roleChangeProblem([ana, pedro], "ana", "OWNER")).toBeNull();
    expect(roleChangeProblem([ana, bia, pedro], "ana", "VIEWER")).toBeNull();
  });

  it("promove e rebaixa os outros", () => {
    expect(roleChangeProblem([ana, pedro], "pedro", "OWNER")).toBeNull();
    expect(roleChangeProblem([ana, pedro], "pedro", "VIEWER")).toBeNull();
  });

  it("recusa papel inválido e pessoa de fora", () => {
    expect(roleChangeProblem([ana, pedro], "pedro", "ADMIN")).toBe("Escolha um papel válido.");
    expect(roleChangeProblem([ana, pedro], "zeca", "EDITOR")).toContain("não faz mais parte");
  });
});

describe("remover pessoa", () => {
  it("responsável remove quem edita ou vê", () => {
    expect(removalProblem([ana, pedro, lu], "ana", "pedro")).toBeNull();
    expect(removalProblem([ana, pedro, lu], "ana", "lu")).toBeNull();
  });

  it("não remove a si mesma nem o último responsável", () => {
    expect(removalProblem([ana, pedro], "ana", "ana")).toContain("Sair da família");
    expect(removalProblem([ana, pedro], "pedro", "ana")).toBe(LAST_OWNER_MESSAGE);
    expect(removalProblem([ana, bia], "ana", "bia")).toBeNull();
  });

  it("pessoa que já saiu", () => {
    expect(removalProblem([ana], "ana", "pedro")).toContain("não faz mais parte");
  });
});

describe("sair da família", () => {
  it("qualquer pessoa sai, menos o último responsável", () => {
    expect(leaveProblem([ana, pedro, lu], "pedro")).toBeNull();
    expect(leaveProblem([ana, pedro, lu], "lu")).toBeNull();
    expect(leaveProblem([ana, pedro], "ana")).toContain("Só você é responsável principal");
    expect(leaveProblem([ana], "ana")).toContain("Só você é responsável principal");
    expect(leaveProblem([ana, bia], "ana")).toBeNull();
    expect(canLeave([ana, bia], "bia")).toBe(true);
    expect(leaveProblem([ana], "zeca")).toContain("não faz mais parte");
  });
});

describe("exibição", () => {
  it("inicial do nome", () => {
    expect(initialOf("ana")).toBe("A");
    expect(initialOf("  Érica")).toBe("É");
    expect(initialOf("")).toBe("?");
  });

  it("você primeiro, depois responsáveis, quem edita e quem vê, por nome", () => {
    const list = [
      { userId: "lu", role: "VIEWER", name: "Lu" },
      { userId: "pedro", role: "EDITOR", name: "Pedro" },
      { userId: "bia", role: "OWNER", name: "Bia" },
      { userId: "carla", role: "EDITOR", name: "Carla" },
      { userId: "zé", role: "VIEWER", name: "Zé" },
    ];
    expect(sortMembers(list, "zé").map((m) => m.userId)).toEqual(["zé", "bia", "carla", "pedro", "lu"]);
  });
});

describe("o que se desfaz quando alguém perde acesso", () => {
  it("quem sai ou é removido perde convites e links; o calendário só muda se a pessoa via o link", () => {
    expect(accessLoss("EDITOR", null)).toEqual({ invites: true, shareLinks: true, calendar: true });
    expect(accessLoss("OWNER", null)).toEqual({ invites: true, shareLinks: true, calendar: true });
    expect(accessLoss("VIEWER", null)).toEqual({ invites: true, shareLinks: true, calendar: false });
  });

  it("rebaixar: convites com o papel de responsável; links e calendário com o de editar", () => {
    expect(accessLoss("OWNER", "EDITOR")).toEqual({ invites: true, shareLinks: false, calendar: false });
    expect(accessLoss("OWNER", "VIEWER")).toEqual({ invites: true, shareLinks: true, calendar: true });
    expect(accessLoss("EDITOR", "VIEWER")).toEqual({ invites: false, shareLinks: true, calendar: true });
  });

  it("promover ou manter não desfaz nada", () => {
    const none = { invites: false, shareLinks: false, calendar: false };
    expect(accessLoss("VIEWER", "EDITOR")).toEqual(none);
    expect(accessLoss("EDITOR", "OWNER")).toEqual(none);
    expect(accessLoss("EDITOR", "EDITOR")).toEqual(none);
  });

  it("mensagem do que foi desfeito, com plural e aviso do calendário", () => {
    expect(revokedAccessText({ invites: 0, shareLinks: 0, calendarRotated: false })).toBe("");
    expect(revokedAccessText({ invites: 1, shareLinks: 2, calendarRotated: true })).toBe(
      `1 convite criado por essa pessoa foi cancelado. 2 links de relatório criados por essa pessoa foram cancelados. ${CALENDAR_CHANGED_TEXT}`
    );
    expect(revokedAccessText({ invites: 3, shareLinks: 1, calendarRotated: false }, true)).toBe(
      "3 convites criados por você foram cancelados. 1 link de relatório criado por você foi cancelado."
    );
    expect(CALENDAR_CHANGED_TEXT).toContain("assinar de novo");
  });
});

describe("confirmar mudança de papel", () => {
  const base = { name: "Pedro", isMe: false, calendarLink: true };

  it("sem mudança de papel (só a relação), não pergunta", () => {
    expect(roleChangeConfirmation({ ...base, from: "EDITOR", to: "EDITOR" })).toBeNull();
    expect(roleChangeConfirmation({ ...base, from: "EDITOR", to: "ADMIN" })).toBeNull();
  });

  it("rebaixar a si mesma avisa que perde a gestão e quem pode desfazer", () => {
    const msg = roleChangeConfirmation({ ...base, name: "Ana", isMe: true, from: "OWNER", to: "VIEWER" })!;
    expect(msg).toContain("Deixar de ser responsável principal?");
    expect(msg).toContain("só outra pessoa responsável principal pode desfazer");
    expect(msg).toContain("deixa de registrar e editar");
    expect(msg).toContain("convites que você criou");
    expect(msg).toContain("links de relatório que você criou");
    expect(msg).toContain("link da agenda no celular será trocado");
  });

  it("promover a responsável principal avisa que a pessoa pode remover você", () => {
    const msg = roleChangeConfirmation({ ...base, from: "EDITOR", to: "OWNER" })!;
    expect(msg).toContain("Tornar Pedro responsável principal?");
    expect(msg).toContain("inclusive você");
    expect(msg).not.toContain("cancelad");
  });

  it("tirar o acesso de editar de outra pessoa avisa links e calendário (só se houver link)", () => {
    const msg = roleChangeConfirmation({ ...base, from: "EDITOR", to: "VIEWER" })!;
    expect(msg).toContain("Mudar o papel de Pedro para “Só visualiza”?");
    expect(msg).toContain("links de relatório que essa pessoa criou");
    expect(msg).toContain("link da agenda no celular será trocado");
    expect(msg).not.toContain("convites");
    const semLink = roleChangeConfirmation({ ...base, from: "EDITOR", to: "VIEWER", calendarLink: false })!;
    expect(semLink).not.toContain("agenda");
  });

  it("dar acesso de editar explica o que muda", () => {
    expect(roleChangeConfirmation({ ...base, from: "VIEWER", to: "EDITOR" })).toBe(
      "Mudar o papel de Pedro para “Pode registrar e editar”? Pedro vai poder registrar, editar e excluir registros da família."
    );
  });
});
