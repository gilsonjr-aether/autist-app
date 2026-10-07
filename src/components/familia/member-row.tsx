import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit } from "@/components/submit-button";
import { Chip } from "@/components/ui";
import { Icon } from "@/components/icons";
import { RELATIONS, ROLES, labelOf } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { accessLoss, initialOf } from "@/lib/familia-rules";
import { changeMemberRole, removeMember } from "@/actions/familia";
import { RoleSaveButton } from "./role-save-button";

export type MemberView = {
  id: string;
  userId: string;
  name: string;
  role: string;
  relation: string | null;
  createdAt: Date;
};

/**
 * Uma pessoa da família. Quem é responsável principal (OWNER) abre
 * "Gerenciar" para mudar o papel/relação ou remover a pessoa.
 * `isLastOwner`: é o único responsável principal, então o papel fica travado.
 * `calendarLink`: a família tem link do calendário ativo (tirar o acesso de
 * quem edita troca esse link, e as confirmações avisam).
 */
export function MemberRow({
  member,
  isMe,
  manage,
  isLastOwner,
  calendarLink = false,
}: {
  member: MemberView;
  isMe: boolean;
  manage: boolean;
  isLastOwner: boolean;
  calendarLink?: boolean;
}) {
  const relation = member.relation ? labelOf(RELATIONS, member.relation, "") : "";
  const roleText = labelOf(ROLES, member.role, "Só visualiza");
  const head = (
    <>
      <span className="avatar" aria-hidden="true">
        {initialOf(member.name)}
      </span>
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-2 min-w-0">
          <span className="truncate font-medium">{member.name}</span>
          {isMe && <Chip tone="accent">você</Chip>}
        </span>
        <span className="block text-[0.8rem] text-muted truncate">
          {relation ? `${relation} · ` : ""}
          {roleText}
        </span>
      </span>
    </>
  );

  if (!manage) {
    return <div className="row">{head}</div>;
  }

  return (
    <details className="row !block">
      <summary className="flex items-center gap-3 min-h-[44px]">
        {head}
        <span className="text-[0.85rem] text-accent font-medium shrink-0">Gerenciar</span>
        <Icon name="chevronRight" size={16} stroke={2.2} className="chev rotate-when-open transition-transform" />
      </summary>
      <div className="pt-3 pb-1 space-y-4">
        <p className="text-[0.8rem] text-muted">Na família desde {formatDate(member.createdAt)}.</p>

        <ActionForm action={changeMemberRole} className="space-y-3">
          <input type="hidden" name="memberId" value={member.id} />
          <div>
            <label htmlFor={`role-${member.id}`}>O que pode fazer</label>
            <select
              id={`role-${member.id}`}
              name="role"
              className="input"
              defaultValue={member.role}
              disabled={isLastOwner}
              aria-describedby={`role-hint-${member.id}`}
            >
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label} — {r.hint}
                </option>
              ))}
            </select>
            {isLastOwner && <input type="hidden" name="role" value="OWNER" />}
            <p id={`role-hint-${member.id}`} className="text-[0.78rem] text-muted mt-1 ml-0.5">
              {isLastOwner
                ? "A família precisa de pelo menos um responsável principal. Para mudar este papel, escolha antes outra pessoa como responsável."
                : isMe
                  ? "Se você deixar de ser responsável principal, não vai mais poder convidar nem mudar o acesso das pessoas."
                  : "Responsável principal pode tudo, inclusive convidar e remover pessoas."}
            </p>
          </div>
          <div>
            <label htmlFor={`relation-${member.id}`}>Relação com a família</label>
            <select id={`relation-${member.id}`} name="relation" className="input" defaultValue={member.relation ?? ""}>
              {!member.relation && <option value="">Não informada</option>}
              {RELATIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <RoleSaveButton
            selectId={`role-${member.id}`}
            currentRole={member.role}
            name={member.name}
            isMe={isMe}
            calendarLink={calendarLink}
          >
            Salvar
          </RoleSaveButton>
        </ActionForm>

        {!isMe && (
          <ActionForm action={removeMember} className="space-y-2">
            <input type="hidden" name="memberId" value={member.id} />
            <ConfirmSubmit
              className="btn btn-danger w-full"
              message={removeMemberMessage(member, calendarLink)}
            >
              <Icon name="trash" size={18} /> Remover da família
            </ConfirmSubmit>
          </ActionForm>
        )}
      </div>
    </details>
  );
}

/** Confirmação de "Remover da família", com o que deixa de funcionar junto. */
export function removeMemberMessage(member: Pick<MemberView, "name" | "role">, calendarLink: boolean): string {
  const parts = [
    `Remover ${member.name} da família? A pessoa deixa de ver e registrar qualquer coisa. Para voltar, só com um novo convite.`,
    "Os convites e os links de relatório que ela criou serão cancelados.",
  ];
  if (calendarLink && accessLoss(member.role, null).calendar) {
    parts.push("O link da agenda no celular será trocado: quem assina a agenda vai precisar assinar de novo.");
  }
  return parts.join(" ");
}
