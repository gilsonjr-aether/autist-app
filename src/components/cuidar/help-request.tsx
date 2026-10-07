"use client";

import { useId, useState } from "react";
import { HELP_REQUESTS, helpMessage, whatsappUrl, type HelpRequestKey } from "@/lib/selfcare";

export type HelpContact = { id: string; name: string; waPhone: string; kindLabel: string };

const NO_CONTACT = "";

/**
 * "Pedir ajuda para alguém": escolhe um pedido pronto e uma pessoa da rede
 * de apoio e abre o WhatsApp com a mensagem escrita. Nada é enviado pelo
 * app — quem manda é você, de dentro do WhatsApp.
 */
export function HelpRequest({ contacts, childName }: { contacts: HelpContact[]; childName: string | null }) {
  const uid = useId();
  const [request, setRequest] = useState<HelpRequestKey>("FICAR_1H");
  const [contactId, setContactId] = useState<string>(contacts[0]?.id ?? NO_CONTACT);
  const contact = contacts.find((c) => c.id === contactId) ?? null;
  const [text, setText] = useState(() => helpMessage("FICAR_1H", { contactName: contacts[0]?.name, childName }));

  function choose(nextRequest: HelpRequestKey, nextContactId: string) {
    setRequest(nextRequest);
    setContactId(nextContactId);
    const c = contacts.find((x) => x.id === nextContactId);
    setText(helpMessage(nextRequest, { contactName: c?.name, childName }));
  }

  const href = whatsappUrl(contact?.waPhone ?? null, text.trim() || helpMessage(request, { contactName: contact?.name, childName }));

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="block font-semibold mb-2 ml-0.5">Do que você precisa?</legend>
        <div className="grid grid-cols-2 gap-2">
          {HELP_REQUESTS.map((r) => (
            <label key={r.value} className="choice !rounded-2xl !items-center !py-2.5 leading-tight">
              <input
                type="radio"
                name={`${uid}-pedido`}
                value={r.value}
                checked={request === r.value}
                onChange={() => choose(r.value, contactId)}
              />
              <span className="text-xl" aria-hidden="true">
                {r.emoji}
              </span>
              <span>{r.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="block font-semibold mb-2 ml-0.5">Para quem?</legend>
        <div className="choices">
          {contacts.map((c) => (
            <label key={c.id} className="choice" title={c.kindLabel}>
              <input
                type="radio"
                name={`${uid}-contato`}
                value={c.id}
                checked={contactId === c.id}
                onChange={() => choose(request, c.id)}
              />
              <span aria-hidden="true">💛</span>
              <span>{c.name}</span>
            </label>
          ))}
          <label className="choice">
            <input
              type="radio"
              name={`${uid}-contato`}
              value={NO_CONTACT}
              checked={contactId === NO_CONTACT}
              onChange={() => choose(request, NO_CONTACT)}
            />
            <span aria-hidden="true">📱</span>
            <span>Escolher no WhatsApp</span>
          </label>
        </div>
      </fieldset>

      <div>
        <label htmlFor={`${uid}-mensagem`} className="block font-semibold mb-2 ml-0.5">
          Mensagem <span className="text-muted font-normal text-[0.85rem]">(pode mudar do seu jeito)</span>
        </label>
        <textarea
          id={`${uid}-mensagem`}
          className="input !py-2.5"
          rows={5}
          maxLength={600}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>

      <a href={href} target="_blank" rel="noopener noreferrer" className="btn btn-lg w-full">
        <span aria-hidden="true">💬</span>
        {contact ? `Abrir conversa com ${contact.name.split(" ")[0]}` : "Abrir no WhatsApp"}
      </a>
      <p className="text-[0.78rem] text-muted -mt-2 text-center">
        O WhatsApp abre com a mensagem pronta. Você confere e envia.
      </p>
    </div>
  );
}
