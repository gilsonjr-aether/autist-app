import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  // permite testar componentes .tsx (o tsconfig usa jsx: preserve para o Next)
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "server-only": path.resolve(__dirname, "src/test/empty.ts"),
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
