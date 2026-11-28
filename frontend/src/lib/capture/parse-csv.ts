import { isValidDateKey } from "@/lib/dates";

export type ParsedImportRow = {
  rowNumber: number;
  name: string;
  amount: number;
  category: string;
  date: string;
  description: string;
  fingerprint: string;
};

export type CsvParseResult =
  | { ok: true; rows: ParsedImportRow[]; skipped: number }
  | { ok: false; error: string };

export type CategoryHint = { name: string; category: string };

export type ImportFingerprintInput = {
  name: string;
  amount: number;
  date: string;
};

export function makeImportFingerprint(row: ImportFingerprintInput) {
  return [row.name, row.amount.toFixed(2), row.date]
    .map((value) => value.trim().toLowerCase())
    .join("|");
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 1000;

const HEADER_ALIASES: Record<string, string[]> = {
  name: ["name", "description", "narration", "particulars", "merchant", "payee"],
  amount: ["amount", "debit", "withdrawal", "spent", "value"],
  category: ["category", "category name", "type", "classification"],
  date: ["date", "transaction date", "posted date", "value date"],
  description: ["description", "note", "notes", "details", "memo"],
};

function splitCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") {
      cell += char;
    }
  }

  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((entry) => entry.some((value) => value.trim() !== ""));
}

function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function mapHeaders(headers: string[]) {
  const normalized = headers.map(normalizeHeader);
  const mapping: Record<string, number> = {};

  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    const index = normalized.findIndex((header) => aliases.includes(header));
    if (index >= 0) mapping[field] = index;
  }

  return mapping;
}

function parseAmount(value: string) {
  let raw = value.replace(/,/g, "").trim();
  for (const prefix of ["₹", "INR", "inr", "Rs.", "rs.", "RS.", "Rs", "rs", "RS"]) {
    if (raw.startsWith(prefix)) {
      raw = raw.slice(prefix.length).trim();
      break;
    }
  }

  const amount = Number(raw);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000) return null;
  return Math.round(amount * 100) / 100;
}

function parseDate(value: string) {
  const raw = value.trim();
  if (isValidDateKey(raw)) return raw;

  const dmy = raw.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2}|\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const rawYear = Number(dmy[3]);
    const year = rawYear < 100 ? 2000 + rawYear : rawYear;
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }

  const ymdSlash = raw.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (ymdSlash) {
    const year = Number(ymdSlash[1]);
    const month = Number(ymdSlash[2]);
    const day = Number(ymdSlash[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }

  return null;
}

export function parseImportCsv(
  fileText: string,
  ownedCategories: string[],
  categoryHints: CategoryHint[] = [],
): CsvParseResult {
  if (new TextEncoder().encode(fileText).length > MAX_FILE_BYTES) {
    return { ok: false, error: "CSV must be 5 MB or smaller." };
  }

  const table = splitCsv(fileText);
  if (table.length < 2) {
    return { ok: false, error: "CSV needs a header row and at least one data row." };
  }

  const mapping = mapHeaders(table[0]);
  const missing = ["name", "amount", "category", "date"].filter(
    (field) => mapping[field] === undefined,
  );

  if (missing.length) {
    return {
      ok: false,
      error: `Missing required column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}.`,
    };
  }

  const categoryLookup = new Map(
    ownedCategories.map((name) => [name.trim().toLowerCase(), name]),
  );
  const hintLookup = new Map(
    categoryHints.map((hint) => [
      hint.name.trim().toLowerCase(),
      hint.category.trim(),
    ]),
  );
  const fallbackCategory = ownedCategories[0] ?? "Other";
  const rows: ParsedImportRow[] = [];
  let skipped = 0;

  for (let index = 1; index < table.length; index += 1) {
    if (rows.length >= MAX_ROWS) {
      skipped += table.length - index;
      break;
    }

    const cells = table[index];
    const name = (cells[mapping.name] ?? "").trim();
    const amount = parseAmount(cells[mapping.amount] ?? "");
    const date = parseDate(cells[mapping.date] ?? "");
    const requestedCategory = (cells[mapping.category] ?? "").trim();
    const hintedCategory = hintLookup.get(name.toLowerCase());
    const category =
      categoryLookup.get(requestedCategory.toLowerCase()) ??
      (hintedCategory && categoryLookup.has(hintedCategory.toLowerCase())
        ? categoryLookup.get(hintedCategory.toLowerCase())
        : undefined) ??
      fallbackCategory;
    const description = (cells[mapping.description] ?? "").trim().slice(0, 500);

    if (!name || name.length > 120 || !amount || !date) {
      skipped += 1;
      continue;
    }

    const base = {
      rowNumber: index + 1,
      name: name.slice(0, 120),
      amount,
      category: category.slice(0, 60),
      date,
      description: description || `Imported from CSV row ${index + 1}`,
    };

    rows.push({ ...base, fingerprint: makeImportFingerprint(base) });
  }

  if (!rows.length) {
    return { ok: false, error: "No valid rows found. Check your CSV values." };
  }

  return { ok: true, rows, skipped };
}
