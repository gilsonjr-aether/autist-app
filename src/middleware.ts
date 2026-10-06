import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session-token";

/*
 * Primeira barreira: sem cookie de sessão válido, as telas do app redirecionam
 * para /login. A checagem completa (usuário existe, sessão não revogada,
 * papel na família) acontece no servidor em requireUser()/requireFamily().
 */

const PUBLIC_PREFIXES = [
  "/login",
  "/registro",
  "/recuperar",
  "/privacidade",
  "/termos",
  "/configurar",
  "/convite/",
  "/r/",
  "/api/calendario/",
  "/api/health",
];

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(p.endsWith("/") ? p : p + "/"))) {
    return NextResponse.next();
  }
  if (!process.env.DATABASE_URL) {
    return NextResponse.redirect(new URL("/configurar", req.url));
  }
  let ok = false;
  try {
    ok = Boolean(await verifySession(req.cookies.get(SESSION_COOKIE)?.value));
  } catch {
    ok = false; // AUTH_SECRET ausente
  }
  if (!ok) {
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/|icon|apple-touch-icon|favicon|manifest.webmanifest|robots.txt).*)"],
};
