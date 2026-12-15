import "server-only";

import { redirect } from "next/navigation";

import {
  currentMonthKey,
  isValidDateKey,
  isValidMonthKey,
  monthLabel,
  shiftMonth,
  todayKey,
} from "@/lib/dates";
import { occurrencesInRange } from "@/lib/recurring";
import { createClient } from "@/lib/supabase/server";

export type CalendarEventKind =
  | "bill"
  | "income"
  | "goal"
  | "expense"
  | "receipt";

export type CalendarEvent = {
  id: string;
  date: string;
  kind: CalendarEventKind;
  title: string;
  amount: number | null;
  href: string;
  tone: "brand" | "warn" | "ai" | "muted";
};

export type CalendarDay = {
  date: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  events: CalendarEvent[];
};

export type CalendarData = {
  user: { id: string; email: string; name: string };
  currency: string;
  monthKey: string;
  monthLabel: string;
  previousMonth: string;
  nextMonth: string;
  days: CalendarDay[];
  events: CalendarEvent[];
  selectedDate: string;
  totalDue: number;
  totalIncome: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function resolveCalendarMonth(value: string | undefined) {
  const current = currentMonthKey();
  if (!isValidMonthKey(value)) return current;
  if (value < shiftMonth(current, -24)) return shiftMonth(current, -24);
  if (value > shiftMonth(current, 24)) return shiftMonth(current, 24);
  return value;
}

export async function getCalendarData(
  params: SearchParams,
): Promise<CalendarData> {
  const monthKey = resolveCalendarMonth(first(params.month));
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect(
      `/login?next=${encodeURIComponent(`/calendar?month=${monthKey}`)}`,
    );
  }

  const [year, month] = monthKey.split("-").map(Number);
  const firstOfMonth = new Date(year, month - 1, 1);
  const gridStart = new Date(year, month - 1, 1 - firstOfMonth.getDay());
  const gridEnd = new Date(gridStart);
  gridEnd.setDate(gridStart.getDate() + 42);
  const gridStartKey = dateKey(gridStart);
  const gridEndKey = dateKey(gridEnd);

  const [settingsResult, recurringResult, goalsResult, transactionsResult] =
    await Promise.all([
      supabase
        .from("user_settings")
        .select("display_name, currency")
        .eq("user_id", user.id)
        .limit(1),
      supabase
        .from("recurring_expenses")
        .select("id, name, type, amount, category, frequency, start_date, is_active")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .order("start_date"),
      supabase
        .from("goals")
        .select("id, name, target_date")
        .eq("user_id", user.id)
        .eq("is_active", true),
      supabase
        .from("transactions")
        .select("id, name, type, amount, date")
        .eq("user_id", user.id)
        .gte("date", gridStartKey)
        .lt("date", gridEndKey)
        .order("date", { ascending: true }),
    ]);

  const errors = [
    settingsResult.error,
    recurringResult.error,
    goalsResult.error,
    transactionsResult.error,
  ].filter(Boolean);
  if (errors.length) {
    throw new Error(
      `Could not load calendar: ${errors.map((error) => error?.message).join(" | ")}`,
    );
  }

  const events: CalendarEvent[] = [];

  for (const plan of recurringResult.data ?? []) {
    const isIncome = plan.type === "income";
    for (const date of occurrencesInRange(
      {
        startDate: String(plan.start_date ?? ""),
        frequency: plan.frequency,
        isActive: Boolean(plan.is_active),
      },
      gridStartKey,
      gridEndKey,
      700,
    )) {
      events.push({
        id: `recurring:${plan.id}:${date}`,
        date,
        kind: isIncome ? "income" : "bill",
        title: String(plan.name ?? "Recurring plan"),
        amount: Number(plan.amount) || 0,
        href: `/recurring?edit=${plan.id}`,
        tone: isIncome ? "brand" : "warn",
      });
    }
  }

  for (const goal of goalsResult.data ?? []) {
    const targetDate = goal.target_date ? String(goal.target_date).slice(0, 10) : "";
    if (isValidDateKey(targetDate)) {
      events.push({
        id: `goal:${goal.id}`,
        date: targetDate,
        kind: "goal",
        title: String(goal.name ?? "Goal"),
        amount: null,
        href: "/goals",
        tone: "ai",
      });
    }
  }

  for (const transaction of transactionsResult.data ?? []) {
    const date = String(transaction.date ?? "").slice(0, 10);
    if (!isValidDateKey(date) || transaction.type === "transfer") continue;
    const isIncome = transaction.type === "income";

    events.push({
      id: `transaction:${transaction.id}`,
      date,
      kind: isIncome ? "receipt" : "expense",
      title: String(transaction.name ?? (isIncome ? "Income" : "Expense")),
      amount: Number(transaction.amount) || 0,
      href: "/transactions",
      tone: isIncome ? "brand" : "muted",
    });
  }

  const byDate = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    const bucket = byDate.get(event.date) ?? [];
    bucket.push(event);
    byDate.set(event.date, bucket);
  }
  for (const bucket of byDate.values()) {
    bucket.sort((a, b) => a.kind.localeCompare(b.kind) || a.title.localeCompare(b.title));
  }

  const today = todayKey();
  const days: CalendarDay[] = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    const key = dateKey(date);

    return {
      date: key,
      day: date.getDate(),
      inMonth: key.startsWith(monthKey),
      isToday: key === today,
      events: byDate.get(key) ?? [],
    };
  });

  const requestedDate = first(params.date);
  const selectedDate =
    requestedDate && isValidDateKey(requestedDate) && days.some((day) => day.date === requestedDate)
      ? requestedDate
      : days.find((day) => day.isToday)?.date ?? `${monthKey}-01`;

  const monthEvents = events.filter((event) => event.date.startsWith(monthKey));
  const totalDue = monthEvents
    .filter((event) => event.kind === "bill" || event.kind === "expense")
    .reduce((total, event) => total + (event.amount ?? 0), 0);
  const totalIncome = monthEvents
    .filter((event) => event.kind === "income" || event.kind === "receipt")
    .reduce((total, event) => total + (event.amount ?? 0), 0);

  const settings = settingsResult.data?.[0];
  const displayName =
    String(settings?.display_name ?? "").trim() || user.email?.split("@")[0] || "there";

  return {
    user: { id: user.id, email: user.email ?? "", name: displayName },
    currency: String(settings?.currency ?? "INR"),
    monthKey,
    monthLabel: monthLabel(monthKey),
    previousMonth: shiftMonth(monthKey, -1),
    nextMonth: shiftMonth(monthKey, 1),
    days,
    events,
    selectedDate,
    totalDue,
    totalIncome,
  };
}
