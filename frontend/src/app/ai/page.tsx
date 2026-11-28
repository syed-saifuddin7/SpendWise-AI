import { Shell } from "@/components/spendwise/shell";
import { getForecastData } from "@/lib/data/forecast";

import { AiView } from "./ai-view";

export default async function Page() {
  const data = await getForecastData();

  return (
    <Shell
      title="SpendWise AI"
      subtitle="A grounded forecast of where your spending is heading."
      user={{ name: data.user.name, email: data.user.email }}
    >
      <AiView data={data} />
    </Shell>
  );
}
