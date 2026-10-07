/**
 * Só aceita caminhos internos para redirecionar depois do login/cadastro
 * (evita "open redirect"). Recusa barra invertida e caracteres de controle
 * — ex.: "/\t/site.com", que o navegador normaliza para "//site.com" — e
 * confere a origem com o parser de URL.
 */
export function safeNext(raw: unknown): string {
  const v = typeof raw === "string" ? raw : "";
  if (!v.startsWith("/") || v.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(v)) return "/";
  try {
    const base = "http://caminho-azul.local";
    const u = new URL(v, base);
    if (u.origin !== base) return "/";
    return u.pathname + u.search + u.hash;
  } catch {
    return "/";
  }
}
