import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import PrivacyPage from "@/app/privacidade/page";

/*
 * Política de privacidade pública: o texto precisa bater com o que o app faz
 * (campos cifrados do schema, o que vai para a IA, feed do calendário e o
 * que entra na cópia dos dados).
 */

const html = renderToStaticMarkup(h(PrivacyPage));
const text = html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");

describe("política de privacidade", () => {
  it("não promete criptografia que o banco não tem", () => {
    expect(text).not.toContain("dados de saúde em texto livre são criptografados");
    expect(text).toContain("sem essa camada extra de criptografia");
    // o que fica sem cifra é dito com clareza
    expect(text).toContain("nome, dose, horários e quem receitou cada medicação");
  });

  it("lista como cifrados só campos marcados (cifrado) no schema", () => {
    const schema = readFileSync(resolve(__dirname, "../../prisma/schema.prisma"), "utf8");
    const cifrados = [...schema.matchAll(/^\s*(\w+)\s+String\??\s+\/\/\/\s*\(cifrado\)/gm)].map((x) => x[1]);
    // a ficha inteira, as anotações do diário, observações, perguntas e Cuidar de mim
    for (const campo of ["likes", "dislikes", "sensory", "calming", "communicationTips", "allergies", "healthNotes", "healthPlan", "antecedent", "behavior", "consequence", "note", "notes", "text", "answer"]) {
      expect(cifrados).toContain(campo);
    }
    for (const trecho of ["plano de saúde", "o que aconteceu antes", "perguntas para a consulta e as respostas", "Cuidar de mim", "verificação em duas etapas"]) {
      expect(text).toContain(trecho);
    }
  });

  it("diz quem é o provedor de IA, o que vai e a transferência internacional", () => {
    expect(text).toContain("Anthropic");
    expect(text).toContain("Estados Unidos");
    expect(text).toContain("até 30 registros de crise");
    expect(text).toContain("até 300 caracteres");
    expect(text).toContain("Não enviamos o nome da criança");
    expect(text).toContain("transferência internacional de dados sensíveis");
    expect(text).toContain("art. 33, VIII");
  });

  it("menciona o feed do calendário por link secreto", () => {
    expect(text).toContain("link secreto");
    expect(text).toContain("Agenda › Agenda no celular");
    expect(text).toContain("título, o horário, o local e o profissional");
  });

  it("diz o que fica de fora da cópia dos dados", () => {
    expect(text).not.toContain("cópia completa");
    expect(text).toContain("os convites que você criou");
    expect(text).toContain("Ficam de fora, de propósito");
  });
});
