import Link from "next/link";

import { Shell } from "@/components/spendwise/shell";

export default function NotFound() {
  return (
    <Shell
      title="Page not found"
      subtitle="That page isn't part of your SpendWise workspace."
    >
      <div className="sw-card mx-auto max-w-lg p-8 text-center">
        <div className="text-5xl">🧭</div>
        <h2 className="mt-4 text-xl font-bold">Nothing here, captain</h2>
        <p className="mt-2 text-sm leading-6 sw-muted">
          The link may be old, or the page moved while the v2 rebuild was in
          progress. Your money is exactly where you left it.
        </p>
        <Link
          href="/dashboard"
          className="mt-5 inline-flex rounded-xl px-4 py-2 text-sm font-semibold text-white"
          style={{ background: "var(--brand)" }}
        >
          Back to dashboard
        </Link>
      </div>
    </Shell>
  );
}
