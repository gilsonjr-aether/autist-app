import { getFamilyContext } from "@/lib/access";

export const dynamic = "force-dynamic";

/** Modo criança: sem menu do app, só o conteúdo em tela cheia (exige login e família). */
export default async function KidLayout({ children }: { children: React.ReactNode }) {
  await getFamilyContext();
  return <div className="kid-mode">{children}</div>;
}
