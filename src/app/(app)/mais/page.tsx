import Link from "next/link";
import { getActiveChild, requireFamily } from "@/lib/access";
import { ROLES, labelOf } from "@/lib/constants";
import { childCallName } from "@/lib/diary";
import { moreGroups } from "@/lib/home-logic";
import { LinkRow, List, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";
import { logoutAction } from "@/actions/auth";
import { switchFamily } from "@/actions/context";

export const metadata = { title: "Mais" };

/** Todas as áreas do app, a família ativa, a troca de família e o "Sair". */
export default async function MorePage() {
  const ctx = await requireFamily();
  const child = await getActiveChild(ctx);
  const groups = moreGroups({
    canEdit: ctx.canEdit,
    childName: child ? childCallName(child) : null,
    totpEnabled: ctx.user.totpEnabled,
  });
  const roleLabel = labelOf(ROLES, ctx.role, "Membro");
  const others = ctx.families.length > 1;

  return (
    <>
      <PageHeader title="Mais" subtitle="Todas as áreas do Caminho Azul." />

      <div className="space-y-7">
        {others ? (
          <List title="Suas famílias" footer="Você participa de mais de uma família. Toque em outra para trocar.">
            {ctx.families.map((f) =>
              f.id === ctx.family.id ? (
                <div key={f.id} className="row" aria-current="true">
                  <span className="avatar" aria-hidden="true">
                    🏠
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold truncate">{f.name}</span>
                    <span className="block text-[0.8rem] text-muted truncate">Seu acesso: {labelOf(ROLES, f.role, "Membro")}</span>
                  </span>
                  <span className="chip chip-accent">
                    <Icon name="check" size={14} stroke={2.4} /> Aberta agora
                  </span>
                </div>
              ) : (
                <form key={f.id} action={switchFamily}>
                  <input type="hidden" name="familyId" value={f.id} />
                  <button type="submit" className="row cursor-pointer" aria-label={`Trocar para ${f.name}`}>
                    <span className="avatar" aria-hidden="true">
                      🏡
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block truncate">{f.name}</span>
                      <span className="block text-[0.8rem] text-muted truncate">Seu acesso: {labelOf(ROLES, f.role, "Membro")}</span>
                    </span>
                    <span className="text-accent text-[0.85rem] font-medium">Trocar</span>
                  </button>
                </form>
              )
            )}
          </List>
        ) : (
          <div className="card p-4 flex items-center gap-3">
            <span className="avatar" aria-hidden="true">
              🏠
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-semibold truncate">{ctx.family.name}</p>
              <p className="text-[0.8rem] text-muted truncate">
                {ctx.user.name} · Seu acesso: {roleLabel}
              </p>
            </div>
          </div>
        )}

        {groups.map((g) => (
          <List key={g.key} title={g.title}>
            {g.items.map((item) => (
              <LinkRow key={item.href} href={item.href} emoji={item.emoji} title={item.title} subtitle={item.subtitle} />
            ))}
          </List>
        ))}

        <form action={logoutAction}>
          <SubmitButton className="btn btn-lg btn-danger w-full" pendingLabel="Saindo…">
            <Icon name="logout" size={20} /> Sair
          </SubmitButton>
        </form>

        <footer className="text-center text-[0.8rem] text-muted space-y-1 pb-2">
          <p>Caminho Azul · versão de teste (V1)</p>
          <p>
            <Link href="/privacidade" className="link inline-block py-2 px-1">
              Privacidade
            </Link>{" "}
            ·{" "}
            <Link href="/termos" className="link inline-block py-2 px-1">
              Termos
            </Link>
          </p>
          <p>O app não substitui a equipe de saúde.</p>
        </footer>
      </div>
    </>
  );
}
