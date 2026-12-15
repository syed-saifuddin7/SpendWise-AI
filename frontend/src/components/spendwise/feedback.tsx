import { AlertTriangle, RotateCcw } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";

/** Route-level loading state. Shown while a Server Component streams in. */
export function PageSkeleton() {
  return (
    <div
      className="mx-auto max-w-[1500px] p-4 pb-24 md:p-7"
      role="status"
      aria-label="Loading"
    >
      <div className="mb-6">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="mt-3 h-4 w-80 max-w-full" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="sw-card space-y-3 p-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-32" />
            <Skeleton className="h-3 w-20" />
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <div key={index} className="sw-card space-y-4 p-5">
            <Skeleton className="h-4 w-40" />
            {Array.from({ length: 4 }).map((__, row) => (
              <div key={row} className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Shared fallback for route errors and server-action failures. */
export function ErrorState({
  title = "Something went wrong",
  description = "We couldn't load this part of SpendWise. Your data is safe — try again.",
  retry,
  digest,
}: {
  title?: string;
  description?: string;
  retry?: () => void;
  digest?: string;
}) {
  return (
    <div
      role="alert"
      className="sw-card mx-auto mt-10 max-w-lg p-8 text-center"
    >
      <div
        className="mx-auto grid size-12 place-items-center rounded-2xl"
        style={{
          background: "color-mix(in srgb, var(--danger) 12%, transparent)",
          color: "var(--danger)",
        }}
      >
        <AlertTriangle size={24} />
      </div>
      <h2 className="mt-4 text-xl font-bold">{title}</h2>
      <p className="mt-2 text-sm leading-6 sw-muted">{description}</p>
      {retry && (
        <button
          onClick={retry}
          className="mt-5 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white"
          style={{ background: "var(--brand)" }}
        >
          <RotateCcw size={15} />
          Try again
        </button>
      )}
      {digest && (
        <p className="mt-5 text-[11px] sw-muted">Reference: {digest}</p>
      )}
    </div>
  );
}
