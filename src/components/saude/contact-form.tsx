import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { Field } from "@/components/ui";
import { saveContact } from "@/actions/saude";
import { CONTACT_KINDS } from "@/lib/constants";
import { FAMILY_CONTACT } from "@/lib/saude-forms";

export type ContactFormValues = {
  id?: string;
  name: string;
  kind: string;
  childId: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  isEmergency: boolean;
};

/** Cadastro e edição de contato da equipe ou da rede de apoio. */
export function ContactForm({
  values,
  childOptions,
  returnTo,
}: {
  values: ContactFormValues;
  /** Crianças da família (o select só aparece quando há mais de uma). */
  childOptions: { id: string; label: string }[];
  /** Tela para onde voltar depois de salvar (validada de novo na action). */
  returnTo?: string | null;
}) {
  const editing = Boolean(values.id);
  return (
    <ActionForm action={saveContact} className="space-y-6">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      {returnTo && <input type="hidden" name="voltar" value={returnTo} />}

      <section className="card p-4 space-y-4" aria-label="Quem é">
        <Field label="Nome" htmlFor="ct-name">
          <input
            id="ct-name"
            name="name"
            className="input"
            required
            maxLength={80}
            autoComplete="off"
            placeholder="Ex.: Ana (fono), Vó Lia"
            defaultValue={values.name}
          />
        </Field>
        <Field label="Tipo" htmlFor="ct-kind">
          <select id="ct-kind" name="kind" className="input" required defaultValue={values.kind}>
            {CONTACT_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.emoji} {k.label}
              </option>
            ))}
          </select>
        </Field>
        {childOptions.length > 1 ? (
          <Field label="Atende quem" htmlFor="ct-child">
            <select id="ct-child" name="childId" className="input" defaultValue={values.childId || FAMILY_CONTACT}>
              <option value={FAMILY_CONTACT}>Toda a família</option>
              {childOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <input type="hidden" name="childId" value={values.childId || FAMILY_CONTACT} />
        )}
        <label className="choice w-full !justify-start">
          <input type="checkbox" name="isEmergency" defaultChecked={values.isEmergency} />
          <span aria-hidden="true">🚨</span>
          <span>Contato de emergência</span>
        </label>
        <p className="text-[0.78rem] text-muted -mt-2 ml-0.5">
          Aparece no cartão de apresentação da criança. Para pessoas da família e amigas, escolha o tipo “Rede de apoio”: no
          cartão elas aparecem como rede de apoio.
        </p>
      </section>

      <section className="card p-4 space-y-4" aria-label="Como falar">
        <Field label="Telefone / WhatsApp (opcional)" htmlFor="ct-phone" hint="Com DDD, para o botão do WhatsApp funcionar.">
          <input
            id="ct-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            className="input"
            maxLength={30}
            autoComplete="off"
            placeholder="(11) 98765-4321"
            defaultValue={values.phone}
          />
        </Field>
        <Field label="E-mail (opcional)" htmlFor="ct-email">
          <input
            id="ct-email"
            name="email"
            type="email"
            inputMode="email"
            className="input"
            maxLength={120}
            autoComplete="off"
            defaultValue={values.email}
          />
        </Field>
        <Field label="Endereço (opcional)" htmlFor="ct-address">
          <input
            id="ct-address"
            name="address"
            className="input"
            maxLength={200}
            autoComplete="off"
            placeholder="Ex.: Rua das Flores, 100 — sala 3"
            defaultValue={values.address}
          />
        </Field>
        <Field label="Observações (opcional)" htmlFor="ct-notes" hint="Fica protegido com criptografia.">
          <textarea
            id="ct-notes"
            name="notes"
            className="input"
            rows={3}
            maxLength={2000}
            placeholder="Ex.: atende às terças; aceita o plano; prefere mensagem a ligação"
            defaultValue={values.notes}
          />
        </Field>
      </section>

      <SubmitButton className="btn btn-lg w-full" pendingLabel="Salvando…">
        {editing ? "Salvar alterações" : "Salvar contato"}
      </SubmitButton>
    </ActionForm>
  );
}
