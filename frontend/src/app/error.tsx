"use client";

import { useEffect } from "react";

import { ErrorState } from "@/components/spendwise/feedback";

export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorState
      title="We hit a snag"
      description="This screen couldn't load. Nothing was deleted — try again, and if it keeps happening check your connection."
      retry={retry}
      digest={error.digest}
    />
  );
}
