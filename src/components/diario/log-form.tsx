import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { ChoiceGroup, Field, HealthDisclaimer } from "@/components/ui";
import { FOOD_STATUS, HELPED, INTENSITY, LOCATIONS, MILESTONE_AREAS, MOODS, SLEEP_QUALITY, TRIGGERS } from "@/lib/constants";
import { toLocalDateInput, toLocalTimeInput, todayKey } from "@/lib/dates";
import { defaultSleepTimes, type LogType } from "@/lib/diary";
import { saveLog } from "@/actions/diario";
import { RevealOnCheck } from "./reveal-on-check";
import { HealthTagsField } from "./health-tags-field";

/** Valores para preencher o formulário na edição (textos já decifrados). */
export type LogFormInitial = {
  id: string;
  occurredAt: Date;
  mood: number | null;
  intensity: number | null;
  durationMin: number | null;
  triggers: string[];
  helped: string[];
  location: string | null;
  antecedent: string | null;
  behavior: string | null;
  consequence: string | null;
  sleepStart: Date | null;
  sleepEnd: Date | null;
  wakings: number | null;
  sleepQuality: number | null;
  foodStatus: string | null;
  foods: string[];
  healthTags: string[];
  note: string | null;
};

const str = (n: number | null | undefined) => (n === null || n === undefined ? undefined : String(n));

function WhenFields({
  legend,
  dateName,
  timeName,
  date,
  time,
  hint,
}: {
  legend: string;
  dateName: string;
  timeName: string;
  date: string;
  time: string;
  hint?: string;
}) {
  const max = todayKey();
  return (
    <fieldset>
      <legend className="block text-[0.8rem] font-medium text-muted mb-1.5 ml-0.5">{legend}</legend>
      <div className="grid grid-cols-[1.4fr_1fr] gap-2">
        <div>
          <label htmlFor={dateName} className="sr-only">
            Dia
          </label>
          <input id={dateName} name={dateName} type="date" className="input" defaultValue={date} max={max} required />
        </div>
        <div>
          <label htmlFor={timeName} className="sr-only">
            Hora
          </label>
          <input id={timeName} name={timeName} type="time" className="input" defaultValue={time} required />
        </div>
      </div>
      {hint && <p className="text-[0.78rem] text-muted mt-1 ml-0.5">{hint}</p>}
    </fieldset>
  );
}

function NoteField({ label, placeholder, defaultValue, required = false, rows = 3, max = 2000 }: {
  label: string;
  placeholder?: string;
  defaultValue?: string | null;
  required?: boolean;
  rows?: number;
  max?: number;
}) {
  return (
    <Field label={label} htmlFor="note" hint={required ? undefined : "Opcional. Fica protegido com criptografia."}>
      <textarea
        id="note"
        name="note"
        className="input"
        rows={rows}
        maxLength={max}
        placeholder={placeholder}
        defaultValue={defaultValue ?? ""}
        required={required}
      />
    </Field>
  );
}

/**
 * Formulário do diário para um tipo de registro. Serve para criar e para
 * editar (com `initial`). Data e hora sempre editáveis: muitas vezes a mãe
 * registra depois.
 */
export function LogForm({
  type,
  childId,
  childName,
  initial,
  linkedMilestone,
}: {
  type: LogType;
  childId: string;
  childName: string;
  initial?: LogFormInitial;
  linkedMilestone?: { area: string; title: string } | null;
}) {
  const now = new Date();
  const at = initial?.occurredAt ?? now;
  const date = toLocalDateInput(at);
  const time = toLocalTimeInput(at);
  const editing = Boolean(initial);
  const whenHint = editing ? undefined : "Já vem com o horário de agora. Ajuste se estiver registrando depois.";

  let fields: React.ReactNode;
  switch (type) {
    case "CRISE":
      fields = (
        <>
          <WhenFields legend="Quando foi?" dateName="date" timeName="time" date={date} time={time} hint={whenHint} />
          <ChoiceGroup
            legend="Intensidade"
            name="intensity"
            options={INTENSITY}
            size="lg"
            required
            defaultValue={str(initial?.intensity)}
          />
          <Field label="Quanto tempo durou? (minutos)" htmlFor="durationMin" hint="Uma estimativa já ajuda.">
            <input
              id="durationMin"
              name="durationMin"
              type="number"
              inputMode="numeric"
              min={0}
              max={720}
              step={1}
              className="input"
              placeholder="Ex.: 15"
              defaultValue={str(initial?.durationMin)}
            />
          </Field>
          <ChoiceGroup legend="Onde aconteceu?" name="location" options={LOCATIONS} defaultValue={initial?.location} />
          <ChoiceGroup
            legend="O que pode ter provocado? (marque quantos quiser)"
            name="triggers"
            type="checkbox"
            options={TRIGGERS}
            defaultValue={initial?.triggers}
          />
          <ChoiceGroup
            legend="O que ajudou a acalmar?"
            name="helped"
            type="checkbox"
            options={HELPED}
            defaultValue={initial?.helped}
          />
          <fieldset
            className="card p-4 space-y-4"
            style={{ boxShadow: "none", background: "color-mix(in srgb, var(--accent) 6%, var(--card))" }}
          >
            <legend className="sr-only">Antes, durante e depois</legend>
            <div>
              <p className="font-semibold">Antes, durante e depois</p>
              <p className="text-[0.85rem] text-muted mt-0.5">
                Terapeutas chamam isso de modelo ABC. Responda do seu jeito, em poucas palavras. Ajuda muito a equipe a
                entender o que leva às crises.
              </p>
            </div>
            <Field label="Antes: o que aconteceu antes?" htmlFor="antecedent">
              <textarea
                id="antecedent"
                name="antecedent"
                className="input"
                rows={2}
                maxLength={2000}
                placeholder="Ex.: desliguei a TV para irmos tomar banho"
                defaultValue={initial?.antecedent ?? ""}
              />
            </Field>
            <Field label={`Durante: o que ${childName} fez?`} htmlFor="behavior">
              <textarea
                id="behavior"
                name="behavior"
                className="input"
                rows={2}
                maxLength={2000}
                placeholder="Ex.: chorou alto, se jogou no chão, tapou os ouvidos"
                defaultValue={initial?.behavior ?? ""}
              />
            </Field>
            <Field label="Depois: o que foi feito e como terminou?" htmlFor="consequence">
              <textarea
                id="consequence"
                name="consequence"
                className="input"
                rows={2}
                maxLength={2000}
                placeholder="Ex.: levei para o quarto com pouca luz e se acalmou em 10 minutos"
                defaultValue={initial?.consequence ?? ""}
              />
            </Field>
            <p className="text-[0.78rem] text-muted">🔒 Esses textos ficam protegidos com criptografia.</p>
          </fieldset>
          <NoteField label="Outras observações" defaultValue={initial?.note} />
        </>
      );
      break;

    case "SONO": {
      const d = defaultSleepTimes(now);
      const start = initial?.sleepStart;
      const end = initial?.sleepEnd ?? initial?.occurredAt;
      fields = (
        <>
          <WhenFields
            legend="Dormiu"
            dateName="sleepStartDate"
            timeName="sleepStartTime"
            date={start ? toLocalDateInput(start) : d.startDate}
            time={start ? toLocalTimeInput(start) : d.startTime}
          />
          <WhenFields
            legend="Acordou"
            dateName="sleepEndDate"
            timeName="sleepEndTime"
            date={end ? toLocalDateInput(end) : d.endDate}
            time={end ? toLocalTimeInput(end) : d.endTime}
            hint={editing ? undefined : "Se não lembrar o horário exato, uma estimativa já ajuda."}
          />
          <Field label="Quantas vezes acordou durante a noite?" htmlFor="wakings" hint="Deixe em branco se não souber.">
            <input
              id="wakings"
              name="wakings"
              type="number"
              inputMode="numeric"
              min={0}
              max={30}
              step={1}
              className="input"
              placeholder="Ex.: 2"
              defaultValue={str(initial?.wakings)}
            />
          </Field>
          <ChoiceGroup
            legend="Como foi a noite?"
            name="sleepQuality"
            options={SLEEP_QUALITY}
            size="lg"
            defaultValue={str(initial?.sleepQuality)}
          />
          <NoteField label="Observações" placeholder="Ex.: demorou para pegar no sono, acordou assustado" defaultValue={initial?.note} />
        </>
      );
      break;
    }

    case "ALIMENTACAO":
      fields = (
        <>
          <WhenFields legend="Quando foi?" dateName="date" timeName="time" date={date} time={time} hint={whenHint} />
          <ChoiceGroup
            legend="Como foi a refeição?"
            name="foodStatus"
            options={FOOD_STATUS}
            size="lg"
            required
            defaultValue={initial?.foodStatus}
          />
          <Field label="O que comeu?" htmlFor="foods" hint="Separe por vírgula. Ex.: arroz, feijão, banana">
            <input
              id="foods"
              name="foods"
              className="input"
              maxLength={600}
              autoComplete="off"
              defaultValue={initial?.foods.join(", ") ?? ""}
            />
          </Field>
          {!editing && (
            <RevealOnCheck
              name="tryNew"
              label="Experimentou algo novo?"
              hint="O alimento novo entra na lista de seletividade como “Experimentando”."
            >
              <Field label="Qual alimento novo?" htmlFor="newFoods" hint="Se foi mais de um, separe por vírgula.">
                <input id="newFoods" name="newFoods" className="input" maxLength={300} autoComplete="off" placeholder="Ex.: brócolis" />
              </Field>
            </RevealOnCheck>
          )}
          <NoteField label="Observações" placeholder="Ex.: só comeu separado no prato" defaultValue={initial?.note} />
        </>
      );
      break;

    case "HUMOR":
      fields = (
        <>
          <WhenFields legend="Quando?" dateName="date" timeName="time" date={date} time={time} hint={whenHint} />
          <ChoiceGroup
            legend={`Como ${childName} está?`}
            name="mood"
            options={MOODS}
            size="lg"
            required
            defaultValue={str(initial?.mood)}
          />
          <NoteField label="Quer contar mais?" placeholder="Ex.: chegou animado da terapia" defaultValue={initial?.note} />
        </>
      );
      break;

    case "CONQUISTA":
      fields = (
        <>
          <WhenFields legend="Quando foi?" dateName="date" timeName="time" date={date} time={time} hint={whenHint} />
          <NoteField
            label="Qual foi a conquista?"
            placeholder="Ex.: pediu água com palavras pela primeira vez"
            defaultValue={initial?.note}
            required
            rows={3}
            max={1000}
          />
          <RevealOnCheck
            name="milestone"
            label="É um marco do desenvolvimento"
            hint="Marcos aparecem em destaque na linha do tempo de conquistas."
            defaultChecked={Boolean(linkedMilestone)}
          >
            <ChoiceGroup legend="Área" name="milestoneArea" options={MILESTONE_AREAS} defaultValue={linkedMilestone?.area} />
            <Field
              label="Nome curto do marco (opcional)"
              htmlFor="milestoneTitle"
              hint="Ex.: Primeira palavra. Se deixar em branco, usamos a área (ex.: “Conquista: Comunicação”)."
            >
              <input
                id="milestoneTitle"
                name="milestoneTitle"
                className="input"
                maxLength={120}
                autoComplete="off"
                defaultValue={linkedMilestone?.title ?? ""}
              />
            </Field>
          </RevealOnCheck>
        </>
      );
      break;

    case "SAUDE":
      fields = (
        <>
          <WhenFields legend="Quando foi?" dateName="date" timeName="time" date={date} time={time} hint={whenHint} />
          <HealthTagsField defaultValue={initial?.healthTags} />
          <NoteField
            label="O que você observou?"
            placeholder="Ex.: febre de 38,5 °C à tarde, mais irritado que o normal"
            defaultValue={initial?.note}
          />
          <HealthDisclaimer />
        </>
      );
      break;

    case "NOTA":
      fields = (
        <>
          <WhenFields legend="Quando?" dateName="date" timeName="time" date={date} time={time} hint={whenHint} />
          <NoteField
            label="Anotação"
            placeholder="Ex.: a professora contou que ele brincou com um colega no recreio"
            defaultValue={initial?.note}
            required
            rows={5}
          />
        </>
      );
      break;
  }

  return (
    <div className="card p-4 sm:p-5">
      <ActionForm action={saveLog} className="space-y-4">
        {/* O ActionForm envolve os campos num fieldset "contents"; o espaçamento fica neste div. */}
        <div className="space-y-6">
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="childId" value={childId} />
          {initial && <input type="hidden" name="id" value={initial.id} />}
          {fields}
          <SubmitButton className="btn btn-lg w-full" pendingLabel="Salvando…">
            {editing ? "Salvar alterações" : "Salvar registro"}
          </SubmitButton>
        </div>
      </ActionForm>
    </div>
  );
}
