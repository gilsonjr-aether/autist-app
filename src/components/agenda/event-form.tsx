"use client";

import { useState } from "react";
import type { ActionState } from "@/lib/access";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { ChoiceGroup, Field } from "@/components/ui";
import { EVENT_TYPES, RECURRENCE, REMINDERS } from "@/lib/constants";

export type EventFormValues = {
  id?: string;
  title: string;
  type: string;
  childId: string;
  date: string;
  time: string;
  allDay: boolean;
  durationMin: string;
  location: string;
  contactId: string;
  recurrence: string;
  recurrenceUntil: string;
  remindMin: string;
  notes: string;
};

type Props = {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  values: EventFormValues;
  childOptions: { value: string; label: string }[];
  contactOptions: { id: string; label: string; emoji: string }[];
  submitLabel: string;
};

/** Formulário de compromisso (novo e editar). */
export function EventForm({ action, values, childOptions, contactOptions, submitLabel }: Props) {
  const [allDay, setAllDay] = useState(values.allDay);
  const [recurrence, setRecurrence] = useState(values.recurrence);
  const repeats = recurrence !== "NONE";

  return (
    <ActionForm action={action} className="space-y-6">
      {values.id && <input type="hidden" name="id" value={values.id} />}

      <section className="card p-4 space-y-4" aria-label="O quê">
        <Field label="Nome do compromisso" htmlFor="ev-title">
          <input
            id="ev-title"
            name="title"
            className="input"
            required
            maxLength={120}
            autoComplete="off"
            placeholder="Ex.: Fono com a Ana"
            defaultValue={values.title}
          />
        </Field>
        <ChoiceGroup legend="Tipo" name="type" options={EVENT_TYPES} defaultValue={values.type} required />
        <Field label="Para quem" htmlFor="ev-child" hint="“Toda a família” serve para reuniões, documentos e passeios de todos.">
          <select id="ev-child" name="childId" className="input" defaultValue={values.childId}>
            {childOptions.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
      </section>

      <section className="card p-4 space-y-4" aria-label="Quando">
        <Field label="Data" htmlFor="ev-date">
          <input id="ev-date" name="date" type="date" className="input" required defaultValue={values.date} />
        </Field>
        <label className="choice w-full !justify-start">
          <input
            type="checkbox"
            name="allDay"
            defaultChecked={values.allDay}
            onChange={(e) => setAllDay(e.currentTarget.checked)}
          />
          <span aria-hidden="true">☀️</span>
          <span>Dia inteiro (sem horário)</span>
        </label>
        <div className="grid grid-cols-2 gap-3" style={{ display: allDay ? "none" : undefined }}>
          <Field label="Hora" htmlFor="ev-time">
            <input id="ev-time" name="time" type="time" className="input" required={!allDay} defaultValue={values.time} />
          </Field>
          <Field label="Duração (minutos)" htmlFor="ev-duration">
            <input
              id="ev-duration"
              name="durationMin"
              type="number"
              inputMode="numeric"
              min={5}
              max={720}
              className="input"
              placeholder="60"
              defaultValue={values.durationMin}
            />
          </Field>
        </div>
      </section>

      <section
        className="card p-4 space-y-4"
        aria-label="Repetição"
        onChange={(e) => {
          const t = e.target as HTMLInputElement;
          if (t.name === "recurrence") setRecurrence(t.value);
        }}
      >
        <ChoiceGroup legend="Repete?" name="recurrence" options={RECURRENCE} defaultValue={values.recurrence} required />
        <div style={{ display: repeats ? undefined : "none" }}>
          <Field
            label="Repetir até (opcional)"
            htmlFor="ev-until"
            hint="Deixe em branco se não tem data para acabar. Dá para parar depois, a qualquer momento."
          >
            <input id="ev-until" name="recurrenceUntil" type="date" className="input" defaultValue={values.recurrenceUntil} />
          </Field>
        </div>
      </section>

      <section className="card p-4 space-y-4" aria-label="Detalhes">
        <Field label="Local (opcional)" htmlFor="ev-location">
          <input
            id="ev-location"
            name="location"
            className="input"
            maxLength={200}
            autoComplete="off"
            placeholder="Ex.: Clínica Crescer, sala 3"
            defaultValue={values.location}
          />
        </Field>
        <Field
          label="Profissional (opcional)"
          htmlFor="ev-contact"
          hint={
            <>
              Não está na lista? Salve sem profissional e escolha depois, ao editar. Para cadastrar agora,{" "}
              {/* Abre em outra aba para não perder o que já foi preenchido aqui. */}
              <a href="/saude/equipe/novo" target="_blank" rel="noopener noreferrer" className="link">
                abra a equipe de cuidado em outra aba
              </a>
              .
            </>
          }
        >
          <select id="ev-contact" name="contactId" className="input" defaultValue={values.contactId}>
            <option value="">Nenhum</option>
            {contactOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.emoji} {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Lembrete no celular"
          htmlFor="ev-remind"
          hint="Funciona quando você assina a agenda no celular (Agenda › Receber lembretes no celular)."
        >
          <select id="ev-remind" name="remindMin" className="input" defaultValue={values.remindMin}>
            {REMINDERS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Observações (opcional)"
          htmlFor="ev-notes"
          hint="🔒 Guardadas com criptografia. Só a família vê aqui no app — não vão para o calendário do celular."
        >
          <textarea
            id="ev-notes"
            name="notes"
            className="input"
            rows={3}
            maxLength={2000}
            placeholder="Ex.: levar o relatório da escola, chegar 10 min antes"
            defaultValue={values.notes}
          />
        </Field>
      </section>

      <SubmitButton className="btn btn-lg w-full">{submitLabel}</SubmitButton>
    </ActionForm>
  );
}
