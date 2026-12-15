import { Download, FileSpreadsheet, FileText, Printer } from "lucide-react";
import Link from "next/link";

import { Shell } from "@/components/spendwise/shell";
import { Section } from "@/components/spendwise/ui";

export default function Page() {
  return (
    <Shell
      title="Reports"
      subtitle="Export clean records for analysis, backup or sharing."
    >
      <div className="grid gap-4 md:grid-cols-2">
        <Section title="CSV Export">
          <div
            className="grid place-items-center rounded-2xl p-8 text-center"
            style={{ background: "var(--bg)" }}
          >
            <FileSpreadsheet size={38} className="sw-brand" />
            <b className="mt-3">Transaction Data</b>
            <p className="mt-2 max-w-sm text-sm sw-muted">
              Download your financial records as a spreadsheet-friendly CSV
              file.
            </p>
            <a
              href="/settings/export?format=csv"
              className="mt-5 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-white"
              style={{ background: "var(--brand)" }}
            >
              <Download size={16} /> Download CSV
            </a>
          </div>
        </Section>

        <Section title="PDF Report">
          <div
            className="grid place-items-center rounded-2xl p-8 text-center"
            style={{ background: "var(--bg)" }}
          >
            <FileText size={38} className="sw-brand" />
            <b className="mt-3">Monthly Financial Report</b>
            <p className="mt-2 max-w-sm text-sm sw-muted">
              Open your monthly summary and save it as a PDF from your browser.
            </p>
            <Link
              href="/monthly-summary"
              className="mt-5 inline-flex items-center gap-2 rounded-xl border px-4 py-2.5"
              style={{ borderColor: "var(--line)" }}
            >
              <Printer size={16} /> Open monthly report
            </Link>
          </div>
        </Section>
      </div>
    </Shell>
  );
}
