import { Shell } from "@/components/spendwise/shell";
import { getCalendarData } from "@/lib/data/calendar";

import { CalendarView } from "./calendar-view";

type PageProps = {
  searchParams: Promise<{
    month?: string | string[];
    date?: string | string[];
  }>;
};

export default async function Page({ searchParams }: PageProps) {
  const params = await searchParams;
  const data = await getCalendarData(params);

  return (
    <Shell
      title="Financial Calendar"
      subtitle="Bills, recurring transactions and goals in one place."
      user={{ name: data.user.name, email: data.user.email }}
    >
      <CalendarView data={data} />
    </Shell>
  );
}
