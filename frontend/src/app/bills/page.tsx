import { Shell } from "@/components/spendwise/shell";
import { getBillsData } from "@/lib/data/bills";

import { BillsView } from "./bills-view";

export default async function Page() {
  const data = await getBillsData();

  return (
    <Shell
      title="Bills & Subscriptions"
      subtitle="See recurring commitments before they surprise you."
      user={{ name: data.user.name, email: data.user.email }}
    >
      <BillsView data={data} />
    </Shell>
  );
}
