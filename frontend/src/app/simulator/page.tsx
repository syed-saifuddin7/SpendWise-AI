import { Shell } from "@/components/spendwise/shell";
import { getSimulationData } from "@/lib/data/simulation";

import { SimulatorView } from "./simulator-view";

export default async function Page() {
  const data = await getSimulationData();

  return (
    <Shell
      title="What-if Simulator"
      subtitle="Test money moves before you make them — nothing here is saved."
      user={{ name: data.user.name, email: data.user.email }}
    >
      <SimulatorView data={data} />
    </Shell>
  );
}
