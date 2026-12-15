"use client";

import { Printer } from "lucide-react";

export function PrintReportButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold"
      style={{ borderColor: "var(--line)", background: "var(--panel)" }}
      aria-label="Print or save as PDF"
    >
      <Printer size={15} />
      <span className="hidden sm:inline">Print / Save PDF</span>
    </button>
  );
}
