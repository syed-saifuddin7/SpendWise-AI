import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createZip, toCsv } from "@/lib/export/archive";

const EXPORT_TABLES = [
  "transactions",
  "wallets",
  "goals",
  "goal_contributions",
  "expenses",
  "budgets",
  "category_budgets",
  "categories",
  "recurring_expenses",
  "chat_history",
  "user_settings",
] as const;

type ExportRow = Record<string, unknown>;

function isMissingTable(message: string, code?: string) {
  return (
    code === "PGRST205" ||
    code === "42P01" ||
    /does not exist|schema cache|could not find the table/i.test(message)
  );
}

function stamp() {
  return new Date().toISOString().slice(0, 10);
}

function attachment(body: BodyInit, type: string, filename: string) {
  return new NextResponse(body, {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "You must be signed in to export your data." },
      { status: 401 },
    );
  }

  const format = (
    request.nextUrl.searchParams.get("format") ?? "json"
  ).toLowerCase();

  if (!["json", "csv", "zip"].includes(format)) {
    return NextResponse.json(
      { error: "Choose format=json, format=csv or format=zip." },
      { status: 400 },
    );
  }

  const exported: Record<string, ExportRow[]> = {};
  const unavailable: string[] = [];

  for (const table of EXPORT_TABLES) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .eq("user_id", user.id);

    if (error) {
      // Optional tables (for example chat history) may not exist in every
      // deployment. Skip them instead of failing the whole export.
      if (isMissingTable(error.message, error.code)) {
        unavailable.push(table);
        continue;
      }

      return NextResponse.json(
        { error: `Could not export ${table}: ${error.message}` },
        { status: 500 },
      );
    }

    exported[table] = (data ?? []) as ExportRow[];
  }

  const exportedAt = new Date().toISOString();
  const account = {
    user_id: user.id,
    email: user.email ?? "",
  };
  const payload = {
    exported_at: exportedAt,
    account,
    ...exported,
    ...(unavailable.length > 0 ? { unavailable_tables: unavailable } : {}),
  };
  const date = stamp();

  if (format === "json") {
    return attachment(
      JSON.stringify(payload, null, 2),
      "application/json; charset=utf-8",
      `spendwise-export-${date}.json`,
    );
  }

  const transactions = exported.transactions ?? [];

  if (format === "csv") {
    return attachment(
      toCsv(transactions),
      "text/csv; charset=utf-8",
      `spendwise-transactions-${date}.csv`,
    );
  }

  const accountLines = [
    `SpendWise data export`,
    `Generated: ${exportedAt}`,
    `Account: ${account.email} (${account.user_id})`,
    "",
    "Files:",
    "- spendwise-export.json: complete snapshot of every exported table.",
    "- <table>.csv: one CSV per table, including transactions.",
    ...(unavailable.length
      ? [
          "",
          `Tables unavailable in this deployment: ${unavailable.join(", ")}`,
        ]
      : []),
    "",
    "This archive contains only data owned by the signed-in account.",
  ];

  const files = [
    { name: "README.txt", data: `${accountLines.join("\r\n")}\r\n` },
    { name: "account.json", data: JSON.stringify({ ...account, exported_at: exportedAt }, null, 2) },
    { name: "spendwise-export.json", data: JSON.stringify(payload, null, 2) },
    ...Object.entries(exported).map(([table, rows]) => ({
      name: `${table}.csv`,
      data: toCsv(rows),
    })),
  ];

  return attachment(
    createZip(files),
    "application/zip",
    `spendwise-export-${date}.zip`,
  );
}
