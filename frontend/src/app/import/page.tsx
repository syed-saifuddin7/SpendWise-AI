import { Shell } from "@/components/spendwise/shell";
import { getImportData } from "@/lib/data/import";

import { ImportView } from "./import-view";

export default async function Page() {
  const data = await getImportData();

  return (
    <Shell
      title="Import"
      subtitle="Bring financial data into SpendWise without tedious typing."
      user={{ name: data.user.name, email: data.user.email }}
    >
      <ImportView data={data} />
    </Shell>
  );
}
