import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Target,
  Wallet,
} from "lucide-react";
import Link from "next/link";

import { EmptyState, Metric, Section } from "@/components/spendwise/ui";
import { formatExpenseDate } from "@/lib/dates";
import type {
  CalendarData,
  CalendarEvent,
  CalendarEventKind,
} from "@/lib/data/calendar";
import { formatMoney } from "@/lib/finance";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const KIND_LABEL: Record<CalendarEventKind, string> = {
  bill: "Bill",
  income: "Income",
  goal: "Goal",
  expense: "Spend",
  receipt: "Received",
};

const TONE_COLOR: Record<CalendarEvent["tone"], string> = {
  brand: "var(--brand)",
  warn: "var(--warn)",
  ai: "var(--ai)",
  muted: "var(--muted)",
};

function EventPill({
  event,
  compact = false,
}: {
  event: CalendarEvent;
  compact?: boolean;
}) {
  const color = TONE_COLOR[event.tone];

  return (
    <Link
      href={event.href}
      data-testid="calendar-event"
      data-kind={event.kind}
      data-date={event.date}
      title={`${KIND_LABEL[event.kind]}: ${event.title}${
        event.amount == null ? "" : ` · ${event.amount}`
      }`}
      className={`block truncate rounded-md px-1.5 py-1 text-left text-xs font-semibold transition hover:brightness-95 ${
        compact ? "" : "sm:text-sm"
      }`}
      style={{
        background: `color-mix(in srgb, ${color} 14%, transparent)`,
        color,
      }}
    >
      {event.title}
    </Link>
  );
}

export function CalendarView({ data }: { data: CalendarData }) {
  const monthHref = (month: string) => `/calendar?month=${month}`;
  const dayHref = (date: string) => `/calendar?month=${data.monthKey}&date=${date}`;
  const selected = data.days.find((day) => day.date === data.selectedDate);
  const selectedEvents = selected?.events ?? [];
  const monthEvents = data.events.filter((event) =>
    event.date.startsWith(data.monthKey),
  );

  return (
    <div className="sw-stagger">
      <div
        className="mb-4 flex items-center justify-between gap-3 rounded-2xl p-2"
        style={{ background: "var(--panel)", border: "1px solid var(--line)" }}
        data-testid="calendar-month-nav"
        data-month={data.monthKey}
      >
        <Link
          href={monthHref(data.previousMonth)}
          scroll={false}
          aria-label={`Previous month`}
          className="grid size-9 place-items-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
        >
          <ChevronLeft size={17} />
        </Link>
        <div className="text-center">
          <div className="font-bold">{data.monthLabel}</div>
          <div className="text-xs sw-muted">Financial calendar</div>
        </div>
        <Link
          href={monthHref(data.nextMonth)}
          scroll={false}
          aria-label={`Next month`}
          className="grid size-9 place-items-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
        >
          <ChevronRight size={17} />
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="Bills & spending due"
          value={formatMoney(data.totalDue, data.currency)}
          note={`${monthEvents.filter((event) => event.kind === "bill" || event.kind === "expense").length} events this month`}
          icon={<Wallet size={17} />}
        />
        <Metric
          label="Income expected"
          value={formatMoney(data.totalIncome, data.currency)}
          note="recurring plus recorded"
          icon={<Landmark size={17} />}
        />
        <Metric
          label="Calendar events"
          value={String(monthEvents.length)}
          note={`${data.events.length} in visible grid`}
          icon={<CalendarDays size={17} />}
        />
        <Metric
          label="Goals due"
          value={String(
            monthEvents.filter((event) => event.kind === "goal").length,
          )}
          note="target dates this month"
          icon={<Target size={17} />}
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_0.9fr]">
        <Section
          title={data.monthLabel}
          action={<CalendarDays size={16} className="sw-muted" />}
        >
          <div className="grid grid-cols-7 gap-1 text-center text-xs sw-muted">
            {WEEKDAYS.map((weekday) => (
              <b key={weekday} className="p-1">
                {weekday}
              </b>
            ))}
          </div>
          <div
            className="mt-1 grid grid-cols-7 gap-1"
            data-testid="calendar-grid"
            data-month={data.monthKey}
          >
            {data.days.map((day) => {
              const isSelected = day.date === data.selectedDate;

              return (
                <div
                  key={day.date}
                  data-testid="calendar-day-cell"
                  data-date={day.date}
                  data-in-month={day.inMonth ? "true" : "false"}
                  data-selected={isSelected ? "true" : "false"}
                  className={`min-h-20 rounded-xl border p-1.5 sm:min-h-24 ${
                    isSelected ? "ring-2" : ""
                  }`}
                  style={{
                    borderColor: isSelected ? "var(--brand)" : "var(--line)",
                    background: day.isToday
                      ? "color-mix(in srgb, var(--brand) 8%, transparent)"
                      : "var(--panel)",
                    opacity: day.inMonth ? 1 : 0.45,
                  }}
                >
                  <Link
                    href={dayHref(day.date)}
                    scroll={false}
                    data-testid="calendar-day"
                    data-date={day.date}
                    data-selected={isSelected ? "true" : "false"}
                    aria-label={`View events for ${formatExpenseDate(day.date)}`}
                    className={`inline-grid size-6 place-items-center rounded-lg text-xs font-bold ${
                      day.isToday ? "text-white" : ""
                    }`}
                    style={
                      day.isToday
                        ? { background: "var(--brand)" }
                        : isSelected
                          ? { color: "var(--brand)" }
                          : undefined
                    }
                  >
                    {day.day}
                  </Link>
                  <div className="mt-1 space-y-1">
                    {day.events.slice(0, 2).map((event) => (
                      <EventPill key={event.id} event={event} compact />
                    ))}
                    {day.events.length > 2 && (
                      <Link
                        href={dayHref(day.date)}
                        scroll={false}
                        className="block px-1 text-[10px] font-semibold sw-muted hover:underline"
                      >
                        +{day.events.length - 2} more
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 border-t pt-3 text-xs sw-muted" style={{ borderColor: "var(--line)" }}>
            {(Object.keys(KIND_LABEL) as CalendarEventKind[]).map((kind) => {
              const tone: CalendarEvent["tone"] =
                kind === "bill"
                  ? "warn"
                  : kind === "goal"
                    ? "ai"
                    : kind === "expense"
                      ? "muted"
                      : "brand";
              return (
                <span key={kind} className="inline-flex items-center gap-1.5">
                  <span
                    className="size-2 rounded-full"
                    style={{ background: TONE_COLOR[tone] }}
                  />
                  {KIND_LABEL[kind]}
                </span>
              );
            })}
          </div>
        </Section>

        <div className="space-y-4">
          <Section
            title="Selected day"
            action={
              <span className="text-xs sw-muted">
                {selectedEvents.length} event{selectedEvents.length === 1 ? "" : "s"}
              </span>
            }
          >
            <div
              data-testid="calendar-selected"
              data-date={data.selectedDate}
              className="mb-3 rounded-xl p-3"
              style={{ background: "var(--bg)" }}
            >
              <b>{formatExpenseDate(data.selectedDate)}</b>
              <p className="mt-1 text-xs sw-muted">
                Bills and goals are projected; expenses are recorded transactions.
              </p>
            </div>
            {selectedEvents.length === 0 ? (
              <EmptyState
                title="Nothing scheduled"
                description="This day is clear. Pick another date on the calendar."
              />
            ) : (
              <div className="space-y-2">
                {selectedEvents.map((event) => (
                  <div
                    key={event.id}
                    className="rounded-xl p-3"
                    style={{ background: "var(--bg)" }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <EventPill event={event} />
                      <span className="shrink-0 text-xs sw-muted">
                        {KIND_LABEL[event.kind]}
                      </span>
                    </div>
                    {event.amount != null && (
                      <p className="mt-2 font-bold">
                        {formatMoney(event.amount, data.currency)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section title="This month at a glance">
            {monthEvents.length === 0 ? (
              <EmptyState
                title="No events this month"
                description="Add recurring plans, goals or transactions to populate your calendar."
              />
            ) : (
              <div className="space-y-2" data-testid="calendar-month-events">
                {monthEvents.slice(0, 8).map((event) => (
                  <div
                    key={event.id}
                    className="flex items-center gap-2 rounded-xl p-2 text-sm"
                    style={{ background: "var(--bg)" }}
                  >
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ background: TONE_COLOR[event.tone] }}
                    />
                    <span className="min-w-0 flex-1 truncate">{event.title}</span>
                    <span className="shrink-0 text-xs sw-muted">
                      {formatExpenseDate(event.date).replace(/ \d{4}$/, "")}
                    </span>
                  </div>
                ))}
                {monthEvents.length > 8 && (
                  <p className="text-xs sw-muted">
                    +{monthEvents.length - 8} more events this month.
                  </p>
                )}
              </div>
            )}
          </Section>
        </div>
      </div>

      <p className="mt-4 text-xs sw-muted">
        Recurring plans are projected from their start date. Goal target dates
        and recorded transactions appear alongside them. Use the links on any
        event to edit the underlying item.
      </p>
    </div>
  );
}

