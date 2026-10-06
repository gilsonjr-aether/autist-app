import { PageHeader } from "@/components/ui";
import { getFamilyContext } from "@/lib/access";

export default async function HomePage() {
  const ctx = await getFamilyContext();
  return <PageHeader title={`Olá, ${ctx.user.name.split(" ")[0]}`} subtitle="Em construção." />;
}
