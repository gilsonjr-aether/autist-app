import type { Metadata, Viewport } from "next";
import { getThemePreference } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Caminho Azul", template: "%s · Caminho Azul" },
  description: "Organize o cuidado do seu filho autista: rotina, diário, terapias, saúde e direitos, num só lugar.",
  icons: { icon: "/icon.svg", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Caminho Azul", statusBarStyle: "default" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f6f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0f171d" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = await getThemePreference();
  return (
    <html lang="pt-BR" data-theme={theme === "auto" ? undefined : theme}>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
