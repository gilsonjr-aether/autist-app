import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Caminho Azul",
    short_name: "Caminho Azul",
    description: "Rotina, diário, terapias e direitos para famílias de crianças autistas.",
    start_url: "/",
    display: "standalone",
    background_color: "#f2f6f8",
    theme_color: "#2e7d9b",
    lang: "pt-BR",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
