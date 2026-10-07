"use client";

import { useContext } from "react";
import { useFormStatus } from "react-dom";
import { FormPendingContext } from "@/components/action-form";
import { roleChangeConfirmation } from "@/lib/familia-rules";

/**
 * "Salvar" do papel de uma pessoa. Quando o papel escolhido no select é
 * diferente do atual, pede confirmação antes de enviar (rebaixar a si
 * mesma, promover alguém a responsável principal, tirar o acesso de editar).
 * Mudar só a relação salva direto.
 */
export function RoleSaveButton({
  selectId,
  currentRole,
  name,
  isMe,
  calendarLink,
  className = "btn btn-secondary w-full",
  children,
}: {
  selectId: string;
  currentRole: string;
  name: string;
  isMe: boolean;
  calendarLink: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const status = useFormStatus();
  const ctxPending = useContext(FormPendingContext);
  const pending = status.pending || ctxPending;
  return (
    <button
      className={className}
      disabled={pending}
      aria-busy={pending}
      onClick={(e) => {
        const select = document.getElementById(selectId);
        if (!(select instanceof HTMLSelectElement) || select.disabled) return;
        const message = roleChangeConfirmation({ name, isMe, from: currentRole, to: select.value, calendarLink });
        if (message && !window.confirm(message)) e.preventDefault();
      }}
    >
      {pending ? "Salvando…" : children}
    </button>
  );
}
