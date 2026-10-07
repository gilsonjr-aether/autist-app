import { describe, expect, it } from "vitest";
import { activityEmoji, activityPhrase, isVisibleActivity, targetsPerson } from "./familia-activity";

describe("atividade recente", () => {
  it("traduz ação + entidade", () => {
    expect(activityPhrase({ action: "CREATE", entity: "LogEntry" })).toBe("adicionou um registro do diário");
    expect(activityPhrase({ action: "UPDATE", entity: "Event" })).toBe("editou um compromisso");
    expect(activityPhrase({ action: "DELETE", entity: "Routine" })).toBe("excluiu uma rotina");
    expect(activityPhrase({ action: "CREATE", entity: "Medication" })).toBe("adicionou uma medicação");
    expect(activityPhrase({ action: "SHARE", entity: "ShareLink" })).toBe("compartilhou um link do relatório");
  });

  it("entrada, saída e convites", () => {
    expect(activityPhrase({ action: "JOIN", entity: "Membership" })).toBe("entrou na família");
    expect(activityPhrase({ action: "LEAVE", entity: "Membership" })).toBe("saiu da família");
    expect(activityPhrase({ action: "INVITE", entity: "Invite" })).toBe("convidou uma pessoa para a família");
    expect(activityPhrase({ action: "REVOKE", entity: "Invite" })).toBe("cancelou um convite");
  });

  it("mudanças em pessoas usam o nome do alvo", () => {
    expect(activityPhrase({ action: "ROLE", entity: "Membership", targetName: "Pedro" })).toBe("mudou o papel de Pedro");
    expect(activityPhrase({ action: "ROLE", entity: "Membership", targetName: "Ana", targetIsYou: true })).toBe("mudou o seu papel");
    expect(activityPhrase({ action: "REMOVE", entity: "Membership", targetName: null })).toBe("removeu uma pessoa da família");
    expect(activityPhrase({ action: "REMOVE", entity: "Membership", targetIsYou: true })).toBe("removeu você da família");
    expect(activityPhrase({ action: "UPDATE", entity: "Membership", targetName: "Lu" })).toBe(
      "atualizou a relação de Lu com a família"
    );
  });

  it("casos especiais e desconhecidos", () => {
    expect(activityPhrase({ action: "UPDATE", entity: "Family" })).toBe("editou os dados da família");
    expect(activityPhrase({ action: "CREATE", entity: "RoutineRun" })).toBe("concluiu uma rotina");
    expect(activityPhrase({ action: "AI_SUMMARY", entity: "Child" })).toBe("gerou um resumo com IA");
    expect(activityPhrase({ action: "ARCHIVE", entity: "Child" })).toBe("arquivou o cadastro de uma criança");
    expect(activityPhrase({ action: "FOO", entity: "Child" })).toBe("mexeu no cadastro da criança");
    expect(activityPhrase({ action: "FOO", entity: "EventAttendance" })).toBe("mexeu na presença de um compromisso");
    expect(activityPhrase({ action: "CREATE", entity: "Bar" })).toBe("adicionou um item");
    expect(activityPhrase({ action: "FOO", entity: "Bar" })).toBe("mexeu em um item");
  });

  it("Cuidar de mim nunca aparece; emoji e alvo", () => {
    expect(isVisibleActivity("SelfCareCheckin")).toBe(false);
    expect(isVisibleActivity("LogEntry")).toBe(true);
    expect(activityEmoji("LogEntry", "CREATE")).toBe("📝");
    expect(activityEmoji("Membership", "JOIN")).toBe("👋");
    expect(activityEmoji("Desconhecida", "CREATE")).toBe("•");
    expect(targetsPerson("Membership")).toBe(true);
    expect(targetsPerson("Event")).toBe(false);
  });
});
