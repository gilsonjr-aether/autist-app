// Build da Vercel: cria/atualiza as tabelas no Neon quando o banco já está
// conectado ao projeto; sem DATABASE_URL o build segue e o app mostra a tela
// de configuração em vez de quebrar o deploy.
import { execSync } from "node:child_process";

const run = (cmd) => execSync(cmd, { stdio: "inherit" });

run("npx prisma generate");
if (process.env.DATABASE_URL) {
  run("npx prisma db push --skip-generate");
} else {
  console.warn("[caminho-azul] DATABASE_URL ausente: pulando prisma db push.");
}
run("npx next build");
