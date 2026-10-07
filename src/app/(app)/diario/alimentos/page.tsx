import { prisma } from "@/lib/db";
import { requireActiveChild } from "@/lib/access";
import { FOOD_ITEM_STATUS } from "@/lib/constants";
import { childCallName, one, plural } from "@/lib/diary";
import { Card, ChoiceGroup, EmptyState, Field, Notice, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit, SubmitButton } from "@/components/submit-button";
import { Icon } from "@/components/icons";
import { addFood, deleteFood, foodTriedAgain, setFoodStatus } from "@/actions/diario";

export const metadata = { title: "Seletividade alimentar" };

const INTRO: Record<string, string> = {
  ACEITA: "Alimentos que entram no prato sem sofrimento.",
  EM_TESTE: "Em exposição: cheirar, tocar e provar já contam.",
  RECUSA: "Por enquanto, não. Tudo bem: preferências mudam com o tempo.",
};

type Food = { id: string; name: string; status: string; tries: number; notes: string | null };

function FoodRow({ food, canEdit, first }: { food: Food; canEdit: boolean; first: boolean }) {
  const sub = [food.tries > 0 ? plural(food.tries, "tentativa", "tentativas") : null, food.notes].filter(Boolean).join(" · ");
  const head = (
    <>
      <span className="flex-1 min-w-0">
        <span className="block font-medium break-words">{food.name}</span>
        {sub && <span className="block text-[0.8rem] text-muted break-words">{sub}</span>}
      </span>
    </>
  );
  const sep = first ? undefined : { borderTop: "1px solid var(--separator)" };

  if (!canEdit) {
    return (
      <div className="row" style={sep}>
        {head}
      </div>
    );
  }

  const others = FOOD_ITEM_STATUS.filter((s) => s.value !== food.status);
  return (
    <details style={sep}>
      <summary className="row">
        {head}
        <span className="text-[0.8rem] text-accent font-medium">Opções</span>
        <Icon name="chevronDown" size={16} stroke={2.2} className="chev" />
      </summary>
      <div className="px-4 pb-4 pt-1 flex flex-wrap gap-2">
        {food.status !== "ACEITA" && (
          <form action={foodTriedAgain}>
            <input type="hidden" name="id" value={food.id} />
            <SubmitButton className="btn btn-sm btn-tinted" pendingLabel="Somando…">
              ➕ Tentou de novo
            </SubmitButton>
          </form>
        )}
        {others.map((s) => (
          <form key={s.value} action={setFoodStatus}>
            <input type="hidden" name="id" value={food.id} />
            <input type="hidden" name="status" value={s.value} />
            <SubmitButton className="btn btn-sm btn-secondary" pendingLabel="Movendo…">
              <span aria-hidden="true">{s.emoji}</span> Mover para {s.label}
            </SubmitButton>
          </form>
        ))}
        <form action={deleteFood}>
          <input type="hidden" name="id" value={food.id} />
          <ConfirmSubmit className="btn btn-sm btn-danger" message={`Tirar ${food.name} da lista?`}>
            <Icon name="trash" size={16} /> Tirar da lista
          </ConfirmSubmit>
        </form>
      </div>
    </details>
  );
}

export default async function FoodsPage({ searchParams }: { searchParams: Promise<{ erro?: string | string[] }> }) {
  const { ctx, child } = await requireActiveChild();
  const { erro } = await searchParams;
  const name = childCallName(child);

  const foods = await prisma.foodItem.findMany({
    where: { childId: child.id },
    select: { id: true, name: true, status: true, tries: true, notes: true },
    take: 1000,
  });
  const byStatus = new Map<string, Food[]>(FOOD_ITEM_STATUS.map((s) => [s.value, []]));
  for (const f of foods.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))) {
    (byStatus.get(f.status) ?? byStatus.get("EM_TESTE")!).push(f);
  }

  return (
    <>
      <PageHeader
        title="Seletividade alimentar"
        emoji="🥦"
        back="/diario"
        backLabel="Diário"
        subtitle={`O que ${name} aceita, está experimentando e recusa.`}
      />

      <div className="space-y-6">
        {one(erro) && (
          <Notice tone="warn">
            {one(erro) === "permissao"
              ? "Você não tem permissão para mudar esta lista."
              : "Não foi possível salvar agora. Tente de novo em instantes."}
          </Notice>
        )}

        {foods.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {FOOD_ITEM_STATUS.map((s) => (
              <div key={s.value} className="card p-3 text-center">
                <div className="text-xl" aria-hidden="true">
                  {s.emoji}
                </div>
                <div className="num text-2xl font-bold">{byStatus.get(s.value)?.length ?? 0}</div>
                <div className="text-[0.75rem] text-muted">{s.label}</div>
              </div>
            ))}
          </div>
        )}

        {ctx.canEdit && (
          <Card title="Adicionar alimento">
            <ActionForm action={addFood} resetOnSuccess className="space-y-3">
              <div className="space-y-4">
                <input type="hidden" name="childId" value={child.id} />
                <Field label="Alimento" htmlFor="food-name">
                  <input
                    id="food-name"
                    name="name"
                    className="input"
                    required
                    maxLength={40}
                    autoComplete="off"
                    placeholder="Ex.: banana amassada"
                  />
                </Field>
                <ChoiceGroup legend="Situação" name="status" options={FOOD_ITEM_STATUS} defaultValue="EM_TESTE" required />
                <Field label="Observação (opcional)" htmlFor="food-notes" hint="Ex.: só da marca X, só sem casca, só morno.">
                  <input id="food-notes" name="notes" className="input" maxLength={200} autoComplete="off" />
                </Field>
                <SubmitButton className="btn w-full">Adicionar</SubmitButton>
              </div>
            </ActionForm>
          </Card>
        )}

        {foods.length === 0 ? (
          <div className="card">
            <EmptyState emoji="🍽️">
              Aqui você acompanha a seletividade alimentar de {name}: o que já aceita, o que está experimentando e o que
              recusa. {ctx.canEdit ? "Comece adicionando um alimento que já faz parte do dia a dia." : ""}
            </EmptyState>
          </div>
        ) : (
          FOOD_ITEM_STATUS.map((s) => {
            const list = byStatus.get(s.value) ?? [];
            return (
              <section key={s.value} aria-labelledby={`foods-${s.value}`}>
                <div className="flex items-end justify-between gap-2 mb-2">
                  <h2 id={`foods-${s.value}`} className="section-title !mb-0">
                    <span aria-hidden="true">{s.emoji}</span> {s.label} ({list.length})
                  </h2>
                </div>
                <div className="list">
                  {list.length === 0 ? (
                    <p className="row text-muted text-[0.9rem]">Nenhum alimento aqui ainda.</p>
                  ) : (
                    list.map((f, i) => <FoodRow key={f.id} food={f} canEdit={ctx.canEdit} first={i === 0} />)
                  )}
                </div>
                <p className="section-footer">{INTRO[s.value]}</p>
              </section>
            );
          })
        )}

        <Card title="Dicas que muitas famílias usam">
          <ul className="space-y-2 text-[0.92rem] list-disc pl-5">
            <li>Ofereça o alimento novo em pouca quantidade, ao lado de um que a criança já aceita, sem pressão.</li>
            <li>Olhar, tocar, cheirar e lamber já são passos importantes. Comemore cada um.</li>
            <li>Pode levar muitas tentativas até um alimento ser aceito. Isso é comum: paciência também é progresso.</li>
            <li>Comer junto e mostrar que você gosta do alimento costuma ajudar mais do que insistir.</li>
          </ul>
          <p className="text-[0.85rem] text-muted mt-3">
            Antes de mudar a alimentação, converse com a nutricionista ou com a fono (terapia alimentar) que acompanha {name}.
          </p>
        </Card>

        <Notice tone="warn" title="Quando procurar a equipe">
          Se a lista de alimentos aceitos for muito pequena, ou se houver perda de peso, engasgos ou vômitos frequentes,
          fale com o pediatra ou com a nutricionista.
        </Notice>
      </div>
    </>
  );
}
