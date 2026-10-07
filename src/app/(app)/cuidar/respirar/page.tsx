import { requireFamily } from "@/lib/access";
import { Card, PageHeader } from "@/components/ui";
import { Breathing } from "@/components/cuidar/breathing";
import { Grounding } from "@/components/cuidar/grounding";
import { CrisisLine } from "@/components/cuidar/crisis-line";

export const metadata = { title: "Respirar 1 minuto" };

export default async function BreathePage() {
  await requireFamily();
  return (
    <>
      <PageHeader
        title="Respirar 1 minuto"
        emoji="🌬️"
        back="/cuidar"
        backLabel="Cuidar de mim"
        subtitle="Uma pausa curta para o corpo desacelerar. Siga o círculo: ele cresce quando você puxa o ar e diminui quando solta."
      />

      <div className="space-y-7">
        <div className="card p-5">
          <Breathing />
        </div>

        <Card
          title="Aterramento 5-4-3-2-1"
          footer="Ajuda quando a cabeça está a mil ou a ansiedade aperta. Vá devagar: não precisa acertar, só perceber."
        >
          <p className="text-[0.9rem] text-muted mb-4">
            Onde você estiver, procure com calma, um sentido de cada vez:
          </p>
          <Grounding />
        </Card>

        <CrisisLine />
      </div>
    </>
  );
}
