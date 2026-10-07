import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { List } from "@/components/ui";
import { restoreChild } from "@/actions/crianca";
import { formatDate } from "@/lib/dates";

export type ArchivedChild = { id: string; name: string; nickname: string | null; emoji: string; color: string; archivedAt: Date | null };

/** Crianças arquivadas, com botões para restaurar ou excluir de vez (só para a responsável principal). */
export function ArchivedChildren({ items }: { items: ArchivedChild[] }) {
  if (items.length === 0) return null;
  return (
    <List
      title="Crianças arquivadas"
      footer="Restaurar traz a criança de volta com todos os registros que já existiam. Excluir apaga os dados dela para sempre."
    >
      {items.map((c) => (
        <div key={c.id} className="row">
          <span className="avatar" style={{ background: `${c.color}33` }} aria-hidden="true">
            {c.emoji}
          </span>
          <span className="flex-1 min-w-0">
            <span className="block truncate font-medium">{c.nickname || c.name}</span>
            {c.archivedAt && <span className="block text-[0.8rem] text-muted">Arquivada em {formatDate(c.archivedAt)}</span>}
          </span>
          <div className="shrink-0 flex items-center gap-2">
            <ActionForm action={restoreChild} className="contents">
              <input type="hidden" name="childId" value={c.id} />
              <SubmitButton className="btn btn-sm btn-tinted" pendingLabel="Restaurando…">
                Restaurar
              </SubmitButton>
            </ActionForm>
            <Link
              href={`/crianca/excluir/${c.id}`}
              className="btn btn-sm btn-ghost text-neg"
              aria-label={`Excluir os dados de ${c.nickname || c.name}`}
            >
              Excluir
            </Link>
          </div>
        </div>
      ))}
    </List>
  );
}
