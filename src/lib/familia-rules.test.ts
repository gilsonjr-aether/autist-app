import { describe, expect, it } from "vitest";
import {
  LAST_OWNER_MESSAGE,
  canLeave,
  initialOf,
  isRole,
  leaveProblem,
  ownerCount,
  removalProblem,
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
