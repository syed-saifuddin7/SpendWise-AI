import { Shell } from "@/components/spendwise/shell";
import { getSearchData } from "@/lib/data/search";

import { SearchView } from "./search-view";

type SearchPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function Page({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const data = await getSearchData(params);

  return (
    <Shell
      title="Search"
      subtitle="Find transactions, wallets, goals, categories, bills and pages."
      user={{ name: data.user.name, email: data.user.email }}
    >
      <SearchView key={data.query} data={data} />
    </Shell>
  );
}
