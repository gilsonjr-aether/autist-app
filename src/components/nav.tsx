"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

// Cinco destinos do dia a dia. O resto mora em "Mais".
const TABS = [
  { href: "/", label: "Início", icon: "home" },
  { href: "/agenda", label: "Agenda", icon: "calendar" },
  { href: "/diario", label: "Diário", icon: "book" },
  { href: "/rotinas", label: "Rotinas", icon: "puzzle" },
  { href: "/mais", label: "Mais", icon: "grid" },
];

// Telas secundárias acendem a aba de onde se chega nelas.
const SECTION_OF: [string, string][] = [
  ["/agenda", "/agenda"],
  ["/diario", "/diario"],
  ["/padroes", "/diario"],
  ["/rotinas", "/rotinas"],
];

function activeTab(pathname: string): string {
  if (pathname === "/") return "/";
  for (const [prefix, tab] of SECTION_OF) {
    if (pathname === prefix || pathname.startsWith(prefix + "/")) return tab;
  }
  return "/mais";
}

export function Nav({ userName, familyName }: { userName: string; familyName: string }) {
  const pathname = usePathname();
  const [tapped, setTapped] = useState<string | null>(null);
  useEffect(() => setTapped(null), [pathname]);
  const current = tapped ?? activeTab(pathname);
  const loading = tapped !== null && tapped !== activeTab(pathname);
  const tap = (href: string) => () => {
    if (href !== pathname) setTapped(href);
  };

  return (
    <>
      {loading && <div className="nav-progress" aria-hidden="true" />}

      {/* Barra lateral — computador */}
      <aside className="hidden md:flex w-60 shrink-0 flex-col gap-1 px-4 py-8 sticky top-0 h-screen">
        <div className="px-3 mb-6">
          <div className="display text-xl flex items-center gap-2">
            <span aria-hidden="true">💙</span> Caminho Azul
          </div>
          <div className="text-xs text-muted truncate mt-0.5">{familyName}</div>
          <div className="text-xs text-muted truncate">{userName}</div>
        </div>
        {TABS.map((t) => {
          const active = current === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              onClick={tap(t.href)}
              className="flex items-center gap-3 rounded-xl px-3 h-11 text-[0.95rem] font-medium transition-colors"
              style={active ? { background: "var(--accent-soft)", color: "var(--accent)" } : { color: "var(--text)" }}
              aria-current={active ? "page" : undefined}
            >
              <Icon name={t.icon} size={20} />
              {t.label}
            </Link>
          );
        })}
      </aside>

      {/* Barra de abas — celular */}
      <nav className="tabbar md:hidden fixed bottom-0 inset-x-0 z-40 flex" aria-label="Navegação principal">
        {TABS.map((t) => {
          const active = current === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              onClick={tap(t.href)}
              className="flex-1 flex flex-col items-center justify-center gap-[3px] pt-2 pb-1.5 text-[10.5px] font-medium"
              style={{ color: active ? "var(--accent)" : "var(--muted)" }}
              aria-current={active ? "page" : undefined}
            >
              <Icon name={t.icon} size={25} stroke={active ? 2 : 1.6} />
              {t.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
