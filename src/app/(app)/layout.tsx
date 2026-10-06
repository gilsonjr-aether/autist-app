import { getActiveChild, getChildren, getFamilyContext } from "@/lib/access";
import { Nav } from "@/components/nav";
import { ChildSwitcher } from "@/components/child-switcher";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getFamilyContext();
  const [all, active] = await Promise.all([getChildren(ctx.family.id), getActiveChild(ctx)]);
  return (
    <div className="md:flex min-h-screen">
      <Nav userName={ctx.user.name} familyName={ctx.family.name} />
      <main className="app-main flex-1 min-w-0 px-4 md:px-10">
        <div className="max-w-2xl mx-auto">
          <div className="no-print flex items-center justify-between gap-2 mb-4 min-h-10">
            <ChildSwitcher active={active} all={all} canEdit={ctx.canEdit} />
            {ctx.role === "VIEWER" && <span className="chip">Somente leitura</span>}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
