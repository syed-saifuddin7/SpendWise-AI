"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Mic, MicOff, X } from "lucide-react";

import { notifySuccess } from "@/services";
import { useOnlineStatus } from "@/hooks";
import { useModalDialog } from "@/hooks/use-modal-dialog";
import { categoryFitsKind } from "@/lib/categories";
import { parseNaturalTransaction, type CapturedDraft } from "@/lib/capture/parse-natural";
import { enqueueTransaction } from "@/lib/offline/queue";

import {
  getCaptureOptions,
  saveCapturedTransaction,
  type CaptureOptions,
} from "./actions";

type SpeechAlternative = { transcript: string };
type SpeechResult = { 0: SpeechAlternative; isFinal: boolean };
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<SpeechResult> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

const EMPTY_OPTIONS: CaptureOptions = { categories: [], wallets: [], hints: [] };

const OPTIONS_CACHE_KEY = "spendwise:capture-options:v1";

/** Category/wallet options cached from the last successful online load, so the
 *  capture dialog can be reviewed offline without waiting on the server. */
function readCachedOptions(): CaptureOptions | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(OPTIONS_CACHE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<CaptureOptions>;
    if (!Array.isArray(parsed.categories) || !Array.isArray(parsed.wallets)) {
      return null;
    }

    return {
      categories: parsed.categories,
      wallets: parsed.wallets,
      hints: Array.isArray(parsed.hints) ? parsed.hints : [],
    };
  } catch {
    return null;
  }
}

function cacheOptions(options: CaptureOptions) {
  try {
    window.localStorage.setItem(OPTIONS_CACHE_KEY, JSON.stringify(options));
  } catch {
    // Private mode or full storage. Offline capture still works with defaults.
  }
}

function findHint(
  draft: CapturedDraft,
  hints: CaptureOptions["hints"],
) {
  return hints.find(
    (hint) =>
      hint.type === draft.type &&
      hint.name.toLowerCase() === draft.name.trim().toLowerCase(),
  );
}

function resolveCategory(
  draft: CapturedDraft,
  categories: CaptureOptions["categories"],
  hints: CaptureOptions["hints"],
) {
  const hint = findHint(draft, hints);
  if (hint) {
    const learned = categories.find(
      (category) =>
        category.name === hint.category &&
        categoryFitsKind(category.kind, draft.type),
    );
    if (learned) return learned.name;
  }

  const exact = categories.find(
    (category) =>
      category.name === draft.category &&
      categoryFitsKind(category.kind, draft.type),
  );
  if (exact) return exact.name;

  const fallback = categories.find((category) =>
    categoryFitsKind(category.kind, draft.type),
  );
  return fallback?.name ?? draft.category;
}

export function VoiceCaptureDialog({
  open,
  onClose,
  triggerRef,
}: {
  open: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLElement | null>;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const [text, setText] = useState("");
  const [draft, setDraft] = useState<CapturedDraft | null>(null);
  const [options, setOptions] = useState<CaptureOptions>(
    () => readCachedOptions() ?? EMPTY_OPTIONS,
  );
  const [ready, setReady] = useState(() => {
    if (typeof navigator === "undefined") return false;
    if (!navigator.onLine) return true;
    return readCachedOptions() !== null;
  });
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [listening, setListening] = useState(false);
  const [allowDuplicate, setAllowDuplicate] = useState(false);

  useModalDialog({ open, onClose, dialogRef, triggerRef });

  const suggestion = useMemo(() => parseNaturalTransaction(text), [text]);

  // Offline, the options Server Action cannot finish. Reviewing with the cached
  // (or built-in) categories is enough: the server resolves the final category
  // when the queued entry syncs.
  const online = useOnlineStatus();
  const canReview = ready || !online;

  useEffect(() => {
    if (!open || !online) return;

    let active = true;

    getCaptureOptions()
      .then((result) => {
        if (!active) return;
        setOptions(result);
        cacheOptions(result);
        setReady(true);
      })
      .catch(() => {
        if (!active) return;
        setError("Could not load your categories and wallets.");
        setReady(true);
      });

    return () => {
      active = false;
      recognitionRef.current?.stop();
      recognitionRef.current = null;
    };
  }, [open, online]);

  function review() {
    if (!canReview) return;

    if (!suggestion.ok) {
      setError(suggestion.error);
      return;
    }

    setDraft({
      ...suggestion.draft,
      category: resolveCategory(
        suggestion.draft,
        options.categories,
        options.hints,
      ),
    });
    setError("");
    setAllowDuplicate(false);
  }

  function toggleListening() {
    setError("");

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const speechWindow = window as SpeechWindow;
    const SpeechConstructor =
      speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;

    if (!SpeechConstructor) {
      setError("Voice input is not supported in this browser. Type the expense instead.");
      return;
    }

    const recognition = new SpeechConstructor();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      if (!transcript) return;
      setText(transcript);
      const parsed = parseNaturalTransaction(transcript);
      if (parsed.ok) {
        setDraft({
          ...parsed.draft,
          category: resolveCategory(
            parsed.draft,
            options.categories,
            options.hints,
          ),
        });
        setError("");
      } else {
        setError(parsed.error);
      }
    };
    recognition.onerror = (event) => {
      setError(`Voice input failed: ${event.error}. You can type instead.`);
      setListening(false);
    };
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    setListening(true);

    try {
      recognition.start();
    } catch {
      setError("Voice input could not start. Try again or type instead.");
      setListening(false);
    }
  }

  function queueDraft(draft: CapturedDraft) {
    return enqueueTransaction({
      type: draft.type,
      name: draft.name,
      amount: draft.amount,
      category: draft.category,
      date: draft.date,
      description: draft.description,
      walletId: null,
    });
  }

  async function confirm() {
    if (!draft) return;

    setPending(true);
    setError("");

    // Known-offline: skip the network entirely and keep the reviewed entry on
    // this device until the queue can replay it.
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      try {
        await queueDraft(draft);
        notifySuccess("Saved offline. It will sync when you're back online.");
        onClose();
      } catch {
        setError("Could not save this on your device. Try again when you're online.");
      } finally {
        setPending(false);
      }
      return;
    }

    try {
      const result = await saveCapturedTransaction({
        ...draft,
        allowDuplicate,
      });

      if (!result.ok) {
        setError(result.error);
        if (result.error.includes("duplicate")) setAllowDuplicate(true);
        return;
      }

      notifySuccess(`${draft.type === "income" ? "Income" : "Expense"} added.`);
      onClose();
    } catch {
      // The connection dropped between the check and the save. Keep the entry
      // instead of losing it, and let the sync loop finish the job.
      try {
        await queueDraft(draft);
        notifySuccess(
          "Network dropped. Saved offline and will sync automatically.",
        );
        onClose();
      } catch {
        setError("Could not save that transaction. Please try again.");
      }
    } finally {
      setPending(false);
    }
  }

  if (!open) return null;

  const categories = options.categories.filter((category) => {
    if (!draft) return true;
    return (
      category.kind === "both" ||
      category.kind === draft.type ||
      (!category.kind && category.name === draft.category)
    );
  });

  const learnedCategory =
    draft && findHint(draft, options.hints)?.category === draft.category;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-end bg-black/40 p-4 md:place-items-center"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="voice-capture-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className="sw-card sw-pop max-h-[90vh] w-full max-w-lg overflow-y-auto outline-none"
      >
        <div
          className="sw-hero flex items-start justify-between gap-4 p-5"
          style={{ borderBottom: "1px solid var(--line)" }}
        >
          <div>
            <h2 id="voice-capture-title" className="text-xl font-bold">
              Say it or type it
            </h2>
            <p className="text-sm sw-muted">
              Try “I spent ₹180 on lunch today” or “Swiggy 450 yesterday”.
            </p>
          </div>
          <button onClick={onClose} aria-label="Close voice capture">
            <X />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={toggleListening}
              aria-pressed={listening}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
              style={{
                borderColor: listening ? "var(--brand)" : "var(--line)",
                color: listening ? "var(--brand)" : undefined,
              }}
              aria-label={listening ? "Stop listening" : "Start voice input"}
            >
              {listening ? <MicOff /> : <Mic />}
            </button>
            <input
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  review();
                }
              }}
              placeholder="Describe your expense or income…"
              aria-label="Transaction sentence"
              className="h-10 min-w-0 flex-1 rounded-xl border bg-transparent px-3 text-sm"
              style={{ borderColor: "var(--line)" }}
            />
            <button
              type="button"
              onClick={review}
              disabled={!canReview}
              aria-label="Review"
              className="h-10 shrink-0 rounded-xl border px-4 text-sm font-semibold disabled:opacity-60"
              style={{ borderColor: "var(--line)" }}
            >
              {canReview ? "Review" : "Loading…"}
            </button>
          </div>

          {listening && (
            <p className="text-xs sw-muted" role="status">
              Listening… speak naturally.
            </p>
          )}

          {error && (
            <p className="rounded-xl border px-3 py-2 text-sm text-red-600" role="alert">
              {error}
            </p>
          )}

          {draft && (
            <div className="space-y-3 rounded-2xl border p-4" style={{ borderColor: "var(--line)" }}>
              <p className="text-xs font-semibold uppercase tracking-wide sw-muted">
                Review before saving
              </p>

              {learnedCategory && (
                <p
                  className="rounded-lg px-3 py-2 text-xs"
                  style={{
                    background: "var(--brand-soft)",
                    color: "var(--brand)",
                  }}
                >
                  Category learned from your past entries. Change it if it is
                  wrong.
                </p>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="mb-1 block sw-muted">Type</span>
                  <select
                    value={draft.type}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        type: event.target.value as CapturedDraft["type"],
                      })
                    }
                    className="h-10 w-full rounded-xl border bg-transparent px-3"
                    style={{ borderColor: "var(--line)" }}
                  >
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                </label>

                <label className="block text-sm">
                  <span className="mb-1 block sw-muted">Amount</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={draft.amount}
                    onChange={(event) =>
                      setDraft({ ...draft, amount: Number(event.target.value) })
                    }
                    className="h-10 w-full rounded-xl border bg-transparent px-3"
                    style={{ borderColor: "var(--line)" }}
                  />
                </label>

                <label className="block text-sm sm:col-span-2">
                  <span className="mb-1 block sw-muted">Name</span>
                  <input
                    value={draft.name}
                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                    className="h-10 w-full rounded-xl border bg-transparent px-3"
                    style={{ borderColor: "var(--line)" }}
                  />
                </label>

                <label className="block text-sm">
                  <span className="mb-1 block sw-muted">Category</span>
                  <select
                    value={draft.category}
                    onChange={(event) =>
                      setDraft({ ...draft, category: event.target.value })
                    }
                    className="h-10 w-full rounded-xl border bg-transparent px-3"
                    style={{ borderColor: "var(--line)" }}
                  >
                    {!categories.some((category) => category.name === draft.category) && (
                      <option value={draft.category}>{draft.category}</option>
                    )}
                    {categories.map((category) => (
                      <option key={category.id} value={category.name}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-sm">
                  <span className="mb-1 block sw-muted">Date</span>
                  <input
                    type="date"
                    value={draft.date}
                    onChange={(event) => setDraft({ ...draft, date: event.target.value })}
                    className="h-10 w-full rounded-xl border bg-transparent px-3"
                    style={{ borderColor: "var(--line)" }}
                  />
                </label>
              </div>

              {allowDuplicate && (
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={allowDuplicate}
                    onChange={(event) => setAllowDuplicate(event.target.checked)}
                    className="mt-1"
                  />
                  <span>Save anyway — I know this may be a duplicate.</span>
                </label>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="rounded-xl border px-4 py-2 text-sm"
                  style={{ borderColor: "var(--line)" }}
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={confirm}
                  disabled={pending}
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                  style={{ background: "var(--brand)" }}
                >
                  {pending ? "Saving…" : "Save transaction"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
