import { Shell } from "@/components/spendwise/shell";
import { getAiPageData } from "@/lib/ai/context";

import { AiView } from "./ai-view";

export default async function Page() {
  const data = await getAiPageData();

  return (
    <Shell
      title="SpendWise AI"
      subtitle="Ask questions and get grounded insights from your real spending data."
      user={{ name: data.user.name, email: data.user.email }}
    >
      <AiView
        context={data.context}
        forecast={data.forecast}
        aiSummary={data.aiSummary}
        aiAvailable={data.aiAvailable}
        memoryEntries={data.memoryEntries}
        activity={data.activity}
      />
    </Shell>
  );
}
