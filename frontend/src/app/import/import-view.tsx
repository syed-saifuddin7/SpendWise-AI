"use client";

import { Camera, FileSpreadsheet, FileText, Loader2, Sparkles, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";

import { Section } from "@/components/spendwise/ui";
import { notifyError, notifySuccess } from "@/services";
import {
  getCaptureOptions,
  saveCapturedTransaction,
  type CaptureOptions,
} from "@/features/quick-add/actions";
import { parseImportCsv, type ParsedImportRow } from "@/lib/capture/parse-csv";
import type { CapturedDraft } from "@/lib/capture/parse-natural";
import { categoryFitsKind, guessCategoryFromText } from "@/lib/categories";
import { todayKey } from "@/lib/dates";
import { formatMoney } from "@/lib/finance";
import type { ImportData } from "@/lib/data/import";

import { extractReceipt, extractStatement } from "./ai-actions";
import { importTransactions, undoImport } from "./actions";
import { deleteReceipt } from "./receipt-actions";
import { uploadReceiptFile } from "./receipt-upload";

type Preview = {
  rows: ParsedImportRow[];
  skipped: number;
  fileName: string;
};

type ImportOutcome = {
  ids: number[];
  inserted: number;
  skipped: number;
};

type Receipt = { path: string; fileName: string };

export function ImportView({ data }: { data: ImportData }) {
  const existing = useMemo(
    () => new Set(data.existingFingerprints),
    [data.existingFingerprints],
  );

  const [preview, setPreview] = useState<Preview | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [includeDuplicates, setIncludeDuplicates] = useState(false);
  const [walletId, setWalletId] = useState("");
  const [error, setError] = useState("");
  const [outcome, setOutcome] = useState<ImportOutcome | null>(null);
  const [pending, setPending] = useState(false);

  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [receiptDraft, setReceiptDraft] = useState<CapturedDraft | null>(null);
  const [captureOptions, setCaptureOptions] = useState<CaptureOptions | null>(null);
  const [receiptWalletId, setReceiptWalletId] = useState("");
  const [allowReceiptDuplicate, setAllowReceiptDuplicate] = useState(false);
  const [extracting, setExtracting] = useState(false);

  const duplicates = preview
    ? preview.rows.filter((row) => existing.has(row.fingerprint)).length
    : 0;

  async function handleFile(file: File | undefined) {
    if (!file) return;

    setError("");
    setOutcome(null);

    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      setPreview(null);
      setSelected([]);
      setError("Choose a .csv file.");
      return;
    }

    try {
      const parsed = parseImportCsv(
        await file.text(),
        data.categories.map((category) => category.name),
        data.categoryHints,
      );

      if (!parsed.ok) {
        setPreview(null);
        setSelected([]);
        setError(parsed.error);
        return;
      }

      setPreview({
        rows: parsed.rows,
        skipped: parsed.skipped,
        fileName: file.name,
      });
      setSelected(
        parsed.rows
          .filter((row) => !existing.has(row.fingerprint))
          .map((row) => row.rowNumber),
      );
      setIncludeDuplicates(false);
    } catch {
      setPreview(null);
      setSelected([]);
      setError("That file could not be read. Try exporting it again.");
    }
  }

  function toggleRow(rowNumber: number, isDuplicate: boolean) {
    if (isDuplicate && !includeDuplicates) return;

    setSelected((current) =>
      current.includes(rowNumber)
        ? current.filter((value) => value !== rowNumber)
        : [...current, rowNumber],
    );
  }

  function toggleDuplicates(checked: boolean) {
    setIncludeDuplicates(checked);
    if (!preview) return;

    setSelected((current) => {
      const next = new Set(current);
      for (const row of preview.rows) {
        if (!existing.has(row.fingerprint)) continue;
        if (checked) next.add(row.rowNumber);
        else next.delete(row.rowNumber);
      }
      return [...next];
    });
  }

  async function runImport() {
    if (!preview || pending || selected.length === 0) return;

    setPending(true);
    setError("");

    try {
      const rows = preview.rows
        .filter((row) => selected.includes(row.rowNumber))
        .map((row) => ({
          ...row,
          walletId: walletId ? Number(walletId) : null,
        }));

      const result = await importTransactions(rows, includeDuplicates);

      if (!result.ok) {
        setError(result.error);
        notifyError(result.error);
        return;
      }

      setOutcome({
        ids: result.ids,
        inserted: result.inserted,
        skipped: result.skipped,
      });
      setPreview(null);
      setSelected([]);
      notifySuccess(
        `Imported ${result.inserted} transaction${result.inserted === 1 ? "" : "s"}.`,
      );
    } catch {
      const message = "The import could not be completed. Please try again.";
      setError(message);
      notifyError(message);
    } finally {
      setPending(false);
    }
  }

  async function undo() {
    if (!outcome || pending) return;

    setPending(true);
    setError("");

    try {
      const result = await undoImport(outcome.ids);

      if (!result.ok) {
        setError(result.error);
        notifyError(result.error);
        return;
      }

      setOutcome(null);
      notifySuccess(
        `Import undone — ${result.deleted} transaction${result.deleted === 1 ? "" : "s"} removed.`,
      );
    } catch {
      const message = "The import could not be undone. Please try again.";
      setError(message);
      notifyError(message);
    } finally {
      setPending(false);
    }
  }

  async function handleReceipt(file: File | undefined) {
    if (!file) return;

    setError("");
    setPending(true);

    try {
      const uploaded = await uploadReceiptFile(file);
      if (!uploaded.ok) {
        setError(uploaded.error);
        notifyError(uploaded.error);
        return;
      }

      const options = await getCaptureOptions();
      const suggested = guessCategoryFromText(file.name);
      const category =
        options.categories.find(
          (option) =>
            option.name === suggested && categoryFitsKind(option.kind, "expense"),
        )?.name ??
        options.categories.find(
          (option) =>
            option.name === "Other" && categoryFitsKind(option.kind, "expense"),
        )?.name ??
        options.categories.find((option) =>
          categoryFitsKind(option.kind, "expense"),
        )?.name ??
        "Other";

      setCaptureOptions(options);
      setReceipt({ path: uploaded.path, fileName: file.name });
      setReceiptDraft({
        type: "expense",
        name: file.name.replace(/\.[^.]+$/, "").slice(0, 120) || "Receipt",
        amount: 0,
        category,
        date: todayKey(),
        description: `Receipt: ${uploaded.path}`,
      });
      setReceiptWalletId("");
      setAllowReceiptDuplicate(false);
    } catch {
      const message = "The receipt could not be uploaded. Please try again.";
      setError(message);
      notifyError(message);
    } finally {
      setPending(false);
    }
  }

  async function handleStatement(file: File | undefined) {
    if (!file) return;

    setError("");
    setOutcome(null);

    if (
      !file.name.toLowerCase().endsWith(".pdf") &&
      file.type !== "application/pdf"
    ) {
      setPreview(null);
      setSelected([]);
      setError("Choose a .pdf bank statement.");
      return;
    }

    setPending(true);
    let uploadedPath: string | null = null;

    try {
      const uploaded = await uploadReceiptFile(file);
      if (!uploaded.ok) {
        setError(uploaded.error);
        notifyError(uploaded.error);
        return;
      }
      uploadedPath = uploaded.path;

      const extracted = await extractStatement(uploaded.path);
      if (!extracted.ok) {
        setError(extracted.error);
        notifyError(extracted.error);
        return;
      }

      setPreview({
        rows: extracted.rows,
        skipped: extracted.skipped,
        fileName: file.name,
      });
      setSelected(
        extracted.rows
          .filter((row) => !existing.has(row.fingerprint))
          .map((row) => row.rowNumber),
      );
      setIncludeDuplicates(false);
      notifySuccess(
        `Read ${extracted.rows.length} expense row(s) from ${file.name}. Review before importing.`,
      );
    } catch {
      const message = "That statement could not be read. Please try again.";
      setError(message);
      notifyError(message);
    } finally {
      // The PDF is only a temporary source; nothing is retained until import.
      if (uploadedPath) {
        try {
          await deleteReceipt(uploadedPath);
        } catch {
          // The read is already complete; a failed cleanup is not fatal.
        }
      }
      setPending(false);
    }
  }

  async function extractWithAi() {
    if (!receipt || pending || extracting) return;

    setExtracting(true);
    setError("");

    try {
      const result = await extractReceipt(receipt.path);

      if (!result.ok) {
        setError(result.error);
        notifyError(result.error);
        return;
      }

      setReceiptDraft((current) => ({
        type: current?.type ?? "expense",
        name: result.draft.name,
        amount: result.draft.amount,
        category: result.draft.category,
        date: result.draft.date,
        description: result.draft.note || current?.description || "",
      }));
      notifySuccess("AI filled in the receipt details. Check them before saving.");
    } catch {
      const message =
        "AI extraction is unavailable. Fill in the details manually.";
      setError(message);
      notifyError(message);
    } finally {
      setExtracting(false);
    }
  }

  async function saveReceipt() {
    if (!receipt || !receiptDraft || pending) return;

    if (
      !Number.isFinite(receiptDraft.amount) ||
      receiptDraft.amount <= 0
    ) {
      setError("Enter a valid amount for this receipt.");
      return;
    }

    setPending(true);
    setError("");

    try {
      const result = await saveCapturedTransaction({
        ...receiptDraft,
        walletId: receiptWalletId ? Number(receiptWalletId) : null,
        allowDuplicate: allowReceiptDuplicate,
      });

      if (!result.ok) {
        setError(result.error);
        if (result.error.includes("duplicate")) setAllowReceiptDuplicate(true);
        return;
      }

      notifySuccess("Receipt saved as a transaction.");
      setReceipt(null);
      setReceiptDraft(null);
      setCaptureOptions(null);
    } catch {
      const message = "The receipt could not be saved. Please try again.";
      setError(message);
      notifyError(message);
    } finally {
      setPending(false);
    }
  }

  async function cancelReceipt() {
    if (!receipt || pending) return;

    setPending(true);

    try {
      const result = await deleteReceipt(receipt.path);
      if (!result.ok) notifyError(result.error);
    } catch {
      notifyError("The uploaded receipt could not be removed.");
    } finally {
      setReceipt(null);
      setReceiptDraft(null);
      setCaptureOptions(null);
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <p
          role="alert"
          className="sw-enter rounded-xl px-4 py-3 text-sm"
          style={{
            background: "color-mix(in srgb, var(--danger) 10%, transparent)",
            color: "var(--danger)",
          }}
        >
          {error}
        </p>
      )}

      <Section title="Import methods">
        <div className="grid gap-4 md:grid-cols-3">
          <div
            className="rounded-2xl border p-4"
            style={{ borderColor: "var(--brand)", background: "var(--bg)" }}
          >
            <FileSpreadsheet size={26} className="sw-brand" />
            <h3 className="mt-3 font-bold">CSV / bank statement</h3>
            <p className="mt-1 text-sm leading-6 sw-muted">
              Review every row before anything is saved. Duplicates are flagged
              for you.
            </p>
            <label
              htmlFor="import-csv-file"
              className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white"
              style={{ background: "var(--brand)" }}
            >
              Choose CSV file
            </label>
            <input
              id="import-csv-file"
              type="file"
              accept=".csv,text/csv"
              aria-label="CSV file"
              disabled={pending}
              onChange={(event) => handleFile(event.target.files?.[0])}
              className="sr-only"
            />
            <p className="mt-3 text-xs leading-5 sw-muted">
              Columns: name, amount, category, date. Optional: description.
              Dates accept YYYY-MM-DD or DD/MM/YYYY.
            </p>
          </div>

          <div
            className="rounded-2xl border p-4"
            style={{ borderColor: "var(--line)", background: "var(--bg)" }}
          >
            <Camera size={26} className="sw-brand" />
            <h3 className="mt-3 font-bold">Scan receipt</h3>
            <p className="mt-1 text-sm leading-6 sw-muted">
              Store a bill privately in your account and review it before it
              becomes a transaction.
            </p>
            <label
              htmlFor="import-receipt-file"
              className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
              style={{ borderColor: "var(--line)" }}
            >
              Upload receipt
            </label>
            <input
              id="import-receipt-file"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              aria-label="Receipt file"
              disabled={pending}
              onChange={(event) => handleReceipt(event.target.files?.[0])}
              className="sr-only"
            />
            <p className="mt-3 text-xs leading-5 sw-muted">
              JPG, PNG, WEBP or PDF up to 10 MB. AI extraction needs a provider
              key; manual review works now.
            </p>
          </div>

          <div
            className="rounded-2xl border p-4"
            style={{ borderColor: "var(--line)", background: "var(--bg)" }}
          >
            <FileText size={26} className="sw-brand" />
            <h3 className="mt-3 font-bold">PDF statement</h3>
            <p className="mt-1 text-sm leading-6 sw-muted">
              Let AI read a PDF bank statement into reviewable expense rows.
            </p>
            <label
              htmlFor="import-pdf-file"
              className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
              style={{ borderColor: "var(--line)" }}
            >
              Choose PDF statement
            </label>
            <input
              id="import-pdf-file"
              type="file"
              accept=".pdf,application/pdf"
              aria-label="PDF statement"
              disabled={pending}
              onChange={(event) => handleStatement(event.target.files?.[0])}
              className="sr-only"
            />
            <p className="mt-3 text-xs leading-5 sw-muted">
              PDF up to 10 MB, first 200 expenses. AI extraction needs a
              provider key. The PDF is discarded after reading; nothing is
              saved until you import.
            </p>
          </div>
        </div>
      </Section>

      {receipt && receiptDraft && (
        <Section
          title="Review receipt"
          action={
            <span className="text-xs sw-muted">{receipt.fileName}</span>
          }
        >
          <p
            className="mb-4 rounded-xl px-3 py-2 text-xs"
            style={{
              background: "var(--brand-soft)",
              color: "var(--brand)",
            }}
          >
            Stored privately in your account. AI extraction needs a provider
            key in staging; otherwise fill in every field manually. Check the
            result either way before saving.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1 block sw-muted">Name</span>
              <input
                value={receiptDraft.name}
                maxLength={120}
                onChange={(event) =>
                  setReceiptDraft({ ...receiptDraft, name: event.target.value })
                }
                className="h-10 w-full rounded-xl border bg-transparent px-3"
                style={{ borderColor: "var(--line)" }}
              />
            </label>

            <label className="block text-sm">
              <span className="mb-1 block sw-muted">Amount</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={receiptDraft.amount || ""}
                onChange={(event) =>
                  setReceiptDraft({
                    ...receiptDraft,
                    amount: Number(event.target.value),
                  })
                }
                className="h-10 w-full rounded-xl border bg-transparent px-3"
                style={{ borderColor: "var(--line)" }}
              />
            </label>

            <label className="block text-sm">
              <span className="mb-1 block sw-muted">Date</span>
              <input
                type="date"
                value={receiptDraft.date}
                onChange={(event) =>
                  setReceiptDraft({ ...receiptDraft, date: event.target.value })
                }
                className="h-10 w-full rounded-xl border bg-transparent px-3"
                style={{ borderColor: "var(--line)" }}
              />
            </label>

            <label className="block text-sm">
              <span className="mb-1 block sw-muted">Category</span>
              <select
                value={receiptDraft.category}
                onChange={(event) =>
                  setReceiptDraft({
                    ...receiptDraft,
                    category: event.target.value,
                  })
                }
                className="h-10 w-full rounded-xl border bg-transparent px-3"
                style={{ borderColor: "var(--line)" }}
              >
                {(captureOptions?.categories ?? []).map((option) => (
                  <option key={option.id} value={option.name}>
                    {option.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm">
              <span className="mb-1 block sw-muted">Wallet</span>
              <select
                value={receiptWalletId}
                onChange={(event) => setReceiptWalletId(event.target.value)}
                className="h-10 w-full rounded-xl border bg-transparent px-3"
                style={{ borderColor: "var(--line)" }}
              >
                <option value="">No wallet</option>
                {(captureOptions?.wallets ?? []).map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {allowReceiptDuplicate && (
            <label className="mt-3 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={allowReceiptDuplicate}
                onChange={(event) =>
                  setAllowReceiptDuplicate(event.target.checked)
                }
              />
              Save anyway — I know this may be a duplicate.
            </label>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={extractWithAi}
              disabled={pending || extracting}
              aria-label="Extract with AI"
              className="inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition hover:bg-[var(--bg)] disabled:opacity-60"
              style={{ borderColor: "var(--line)" }}
            >
              {extracting ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Sparkles size={15} style={{ color: "var(--brand)" }} />
              )}
              {extracting ? "Reading receipt…" : "Extract with AI"}
            </button>
            <button
              type="button"
              onClick={saveReceipt}
              disabled={pending || extracting}
              className="inline-flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
              style={{ background: "var(--brand)" }}
            >
              {pending && <Loader2 size={15} className="animate-spin" />}
              Save transaction
            </button>
            <button
              type="button"
              onClick={cancelReceipt}
              disabled={pending || extracting}
              className="h-10 rounded-xl border px-4 text-sm font-semibold disabled:opacity-60"
              style={{ borderColor: "var(--line)" }}
            >
              Discard receipt
            </button>
          </div>
        </Section>
      )}

      {preview && (
        <Section
          title="Import preview"
          action={
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                setSelected([]);
                setError("");
              }}
              className="text-sm sw-muted transition hover:text-[var(--text)]"
            >
              Discard
            </button>
          }
        >
          <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm sw-muted">
            <span>
              <b style={{ color: "var(--text)" }}>{preview.rows.length}</b> valid
              rows in {preview.fileName}
            </span>
            {preview.skipped > 0 && <span>{preview.skipped} row(s) skipped</span>}
            {duplicates > 0 && <span>{duplicates} possible duplicate(s)</span>}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead>
                <tr className="border-b text-xs uppercase tracking-wide sw-muted" style={{ borderColor: "var(--line)" }}>
                  <th scope="col" className="w-10 py-2">
                    <span className="sr-only">Include</span>
                  </th>
                  <th scope="col" className="py-2">Name</th>
                  <th scope="col" className="py-2">Amount</th>
                  <th scope="col" className="py-2">Category</th>
                  <th scope="col" className="py-2">Date</th>
                  <th scope="col" className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--line)" }}>
                {preview.rows.map((row) => {
                  const isDuplicate = existing.has(row.fingerprint);
                  const isLearned = data.categoryHints.some(
                    (hint) =>
                      hint.name.toLowerCase() === row.name.toLowerCase() &&
                      hint.category === row.category,
                  );
                  return (
                    <tr key={row.rowNumber}>
                      <td className="py-2.5">
                        <input
                          type="checkbox"
                          checked={selected.includes(row.rowNumber)}
                          disabled={isDuplicate && !includeDuplicates}
                          onChange={() => toggleRow(row.rowNumber, isDuplicate)}
                          aria-label={`Include ${row.name} row ${row.rowNumber}`}
                        />
                      </td>
                      <td className="py-2.5 font-medium">{row.name}</td>
                      <td className="py-2.5">{formatMoney(row.amount, "INR")}</td>
                      <td className="py-2.5 sw-muted">{row.category}</td>
                      <td className="py-2.5 sw-muted">{row.date}</td>
                      <td className="py-2.5">
                        {isDuplicate ? (
                          <span
                            className="rounded-full px-2 py-0.5 text-xs font-semibold"
                            style={{
                              background:
                                "color-mix(in srgb, var(--danger) 12%, transparent)",
                              color: "var(--danger)",
                            }}
                          >
                            Possible duplicate
                          </span>
                        ) : isLearned ? (
                          <span
                            className="rounded-full px-2 py-0.5 text-xs font-semibold"
                            style={{
                              background: "var(--brand-soft)",
                              color: "var(--brand)",
                            }}
                          >
                            Learned category
                          </span>
                        ) : (
                          <span className="text-xs sw-muted">New</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-5 flex flex-wrap items-end gap-4 border-t pt-4" style={{ borderColor: "var(--line)" }}>
            <label className="block text-sm">
              <span className="mb-1 block sw-muted">Deposit into wallet</span>
              <select
                value={walletId}
                onChange={(event) => setWalletId(event.target.value)}
                className="h-10 rounded-xl border bg-transparent px-3"
                style={{ borderColor: "var(--line)" }}
              >
                <option value="">No wallet</option>
                {data.wallets.map((wallet) => (
                  <option key={wallet.id} value={wallet.id}>
                    {wallet.name}
                  </option>
                ))}
              </select>
            </label>

            {duplicates > 0 && (
              <label className="flex items-center gap-2 pb-2 text-sm">
                <input
                  type="checkbox"
                  checked={includeDuplicates}
                  onChange={(event) => toggleDuplicates(event.target.checked)}
                />
                Include possible duplicates
              </label>
            )}

            <button
              type="button"
              onClick={runImport}
              disabled={pending || selected.length === 0}
              className="ml-auto inline-flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
              style={{ background: "var(--brand)" }}
            >
              {pending && <Loader2 size={15} className="animate-spin" />}
              Import {selected.length} row{selected.length === 1 ? "" : "s"}
            </button>
          </div>
        </Section>
      )}

      {outcome && (
        <Section title="Import complete">
          <p className="text-sm sw-muted">
            <b style={{ color: "var(--text)" }}>{outcome.inserted}</b> transaction
            {outcome.inserted === 1 ? "" : "s"} added
            {outcome.skipped > 0 ? `, ${outcome.skipped} skipped as duplicate(s)` : ""}.
            You can undo this entire import while the records are still here.
          </p>
          <button
            type="button"
            onClick={undo}
            disabled={pending}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition hover:bg-[var(--bg)] disabled:opacity-60"
            style={{ borderColor: "var(--line)" }}
          >
            <Undo2 size={15} />
            {pending ? "Working…" : "Undo import"}
          </button>
        </Section>
      )}
    </div>
  );
}
