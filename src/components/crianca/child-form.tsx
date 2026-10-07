import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { ChoiceGroup, Field } from "@/components/ui";
import type { ActionState } from "@/lib/access";
import { CHILD_COLORS, CHILD_EMOJIS, DIAGNOSIS_STATUS, SUPPORT_LEVELS } from "@/lib/constants";
import { COMMUNICATION_OPTIONAL, PROFILE_FIELDS, colorName, type ProfileFieldKey } from "@/lib/crianca-profile";
import { todayKey } from "@/lib/dates";

/** Valores para preencher o formulário (textos já decifrados; datas "YYYY-MM-DD"). */
export type ChildFormValues = {
  name: string;
  nickname: string;
  birthDate: string;
  emoji: string;
  color: string;
  diagnosisStatus: string;
  diagnosisDate: string;
  supportLevel: string;
  communication: string;
  school: string;
  schoolGrade: string;
} & Record<ProfileFieldKey, string>;

export const EMPTY_CHILD_VALUES: ChildFormValues = {
  name: "",
  nickname: "",
  birthDate: "",
  emoji: CHILD_EMOJIS[0],
  color: CHILD_COLORS[0],
  diagnosisStatus: "DIAGNOSTICADO",
  diagnosisDate: "",
  supportLevel: "",
  communication: "",
  school: "",
  schoolGrade: "",
  likes: "",
  dislikes: "",
  sensory: "",
  calming: "",
  communicationTips: "",
  allergies: "",
  healthNotes: "",
  healthPlan: "",
};

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

function ProfileTextareas({ values }: { values: ChildFormValues }) {
  return (
    <>
      {PROFILE_FIELDS.map((f) => (
        <Field key={f.key} label={`${f.emoji} ${f.title}`} htmlFor={`f-${f.key}`} hint={f.empty}>
          <textarea
            id={`f-${f.key}`}
            name={f.key}
            className="input scroll-mt-24"
            rows={3}
            maxLength={2000}
            placeholder={f.placeholder}
            defaultValue={values[f.key]}
          />
        </Field>
      ))}
      <p className="text-[0.78rem] text-muted">🔒 Esses textos ficam protegidos com criptografia. Só quem está na família vê.</p>
    </>
  );
}

/**
 * Ficha da criança (cadastrar e editar). Na edição todos os campos ficam
 * abertos; no cadastro, a ficha completa fica recolhida e é opcional.
 */
export function ChildForm({
  action,
  values,
  childId,
  mode,
}: {
  action: Action;
  values: ChildFormValues;
  childId?: string;
  mode: "create" | "edit";
}) {
  const today = todayKey();
  const callName = values.nickname || values.name.split(" ")[0] || "a criança";
  return (
    <ActionForm action={action} className="space-y-6">
      {childId && <input type="hidden" name="childId" value={childId} />}

      <section className="card p-4 space-y-4" aria-labelledby="cf-quem">
        <h2 id="cf-quem" className="font-semibold">
          Quem é
        </h2>
        <Field label="Nome" htmlFor="cf-name">
          <input
            id="cf-name"
            name="name"
            className="input"
            required
            maxLength={60}
            autoComplete="off"
            defaultValue={values.name}
          />
        </Field>
        <Field label="Apelido (opcional)" htmlFor="cf-nickname" hint="É como o app vai chamar a criança nas telas.">
          <input
            id="cf-nickname"
            name="nickname"
            className="input"
            maxLength={40}
            autoComplete="off"
            placeholder="Ex.: Theo"
            defaultValue={values.nickname}
          />
        </Field>
        <Field label="Data de nascimento (opcional)" htmlFor="cf-birth" hint="Ajuda a mostrar a idade e conteúdos certos para a fase.">
          <input id="cf-birth" name="birthDate" type="date" className="input" min="1990-01-01" max={today} defaultValue={values.birthDate} />
        </Field>
        <ChoiceGroup
          legend="Símbolo"
          name="emoji"
          options={CHILD_EMOJIS.map((e) => ({ value: e, label: e }))}
          defaultValue={values.emoji}
        />
        <fieldset>
          <legend className="block text-[0.8rem] font-medium text-muted mb-1.5 ml-0.5">Cor</legend>
          <div className="choices">
            {CHILD_COLORS.map((c) => (
              <label key={c} className="choice !px-3" title={colorName(c)}>
                <input type="radio" name="color" value={c} defaultChecked={values.color === c} />
                <span className="block w-7 h-7 rounded-full" style={{ background: c }} aria-hidden="true" />
                <span className="sr-only">{colorName(c)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="card p-4 space-y-4" aria-labelledby="cf-diag">
        <h2 id="cf-diag" className="font-semibold">
          Diagnóstico e comunicação
        </h2>
        <ChoiceGroup legend="Situação hoje" name="diagnosisStatus" options={DIAGNOSIS_STATUS} defaultValue={values.diagnosisStatus} required />
        <Field label="Data do diagnóstico (opcional)" htmlFor="cf-diagdate">
          <input
            id="cf-diagdate"
            name="diagnosisDate"
            type="date"
            className="input"
            min="1990-01-01"
            max={today}
            defaultValue={values.diagnosisDate}
          />
        </Field>
        <ChoiceGroup legend="Nível de suporte (se já foi informado no laudo)" name="supportLevel" options={SUPPORT_LEVELS} defaultValue={values.supportLevel} />
        <ChoiceGroup legend={`Como ${callName} se comunica`} name="communication" options={COMMUNICATION_OPTIONAL} defaultValue={values.communication} />
      </section>

      <section className="card p-4 space-y-4" aria-labelledby="cf-escola">
        <h2 id="cf-escola" className="font-semibold">
          Escola
        </h2>
        <div className="grid sm:grid-cols-[2fr_1fr] gap-4">
          <Field label="Escola (opcional)" htmlFor="cf-school">
            <input
              id="cf-school"
              name="school"
              className="input"
              maxLength={80}
              autoComplete="off"
              placeholder="Ex.: EMEI Pequeno Príncipe"
              defaultValue={values.school}
            />
          </Field>
          <Field label="Série / turma" htmlFor="cf-grade">
            <input
              id="cf-grade"
              name="schoolGrade"
              className="input"
              maxLength={40}
              autoComplete="off"
              placeholder="Ex.: Infantil 4"
              defaultValue={values.schoolGrade}
            />
          </Field>
        </div>
      </section>

      {mode === "edit" ? (
        <section className="card p-4 space-y-4" aria-labelledby="cf-ficha">
          <div>
            <h2 id="cf-ficha" className="font-semibold">
              Ficha
            </h2>
            <p className="text-[0.85rem] text-muted mt-0.5">
              Escreva do seu jeito, em poucas palavras. Isso vai para o cartão de apresentação e ajuda quem cuida junto.
            </p>
          </div>
          <ProfileTextareas values={values} />
        </section>
      ) : (
        <details className="card p-4">
          <summary className="flex items-center justify-between gap-3 min-h-[44px] font-semibold">
            <span>
              Quer preencher a ficha agora?
              <span className="block text-[0.85rem] text-muted font-normal">Opcional. Gostos, o que incomoda, o que acalma, alergias…</span>
            </span>
            <span className="text-accent text-[0.9rem] shrink-0">Abrir</span>
          </summary>
          <div className="pt-4 space-y-4">
            <ProfileTextareas values={values} />
          </div>
        </details>
      )}

      <SubmitButton className="btn btn-lg w-full" pendingLabel="Salvando…">
        {mode === "edit" ? "Salvar ficha" : "Cadastrar criança"}
      </SubmitButton>
    </ActionForm>
  );
}
