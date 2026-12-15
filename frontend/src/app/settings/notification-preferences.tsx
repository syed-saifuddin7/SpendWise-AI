"use client";

import { Bell, BellRing, Check, MonitorSmartphone } from "lucide-react";
import { useState } from "react";

import { useNotificationPreferences } from "@/hooks";
import type { NotificationPreferences } from "@/lib/notifications";

const ROWS: Array<{
  key: Exclude<keyof NotificationPreferences, "browser">;
  label: string;
  description: string;
}> = [
  {
    key: "budget",
    label: "Monthly budget",
    description: "When spending reaches 80% of your monthly budget or goes over.",
  },
  {
    key: "category",
    label: "Category budgets",
    description: "When a category budget is nearly used up or exceeded.",
  },
  {
    key: "recurring",
    label: "Bills & recurring",
    description: "When a bill is due within three days or becomes overdue.",
  },
  {
    key: "goal",
    label: "Savings goals",
    description: "When a goal falls behind its target date or becomes overdue.",
  },
  {
    key: "cashflow",
    label: "Cash flow",
    description: "When this month's spending passes your recorded income.",
  },
];

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="relative h-6 w-11 shrink-0 rounded-full transition"
      style={{ background: checked ? "var(--brand)" : "var(--line)" }}
    >
      <span
        className="absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition-all"
        style={{ left: checked ? "1.375rem" : "0.125rem" }}
      />
    </button>
  );
}

export function NotificationPreferencesForm() {
  const { prefs, update } = useNotificationPreferences();
  const [message, setMessage] = useState("");

  function toggle(key: Exclude<keyof NotificationPreferences, "browser">, next: boolean) {
    update({ [key]: next });
    setMessage("Notification preferences saved on this device.");
  }

  async function toggleBrowser(next: boolean) {
    if (!next) {
      update({ browser: false });
      setMessage("Browser notifications turned off.");
      return;
    }

    if (typeof window === "undefined" || !("Notification" in window)) {
      setMessage("This browser does not support system notifications.");
      return;
    }

    if (Notification.permission === "granted") {
      update({ browser: true });
      setMessage("Browser notifications enabled while the app is in the background.");
      return;
    }

    if (Notification.permission === "denied") {
      setMessage("Notifications are blocked. Allow them in your browser settings first.");
      return;
    }

    const permission = await Notification.requestPermission();

    if (permission === "granted") {
      update({ browser: true });
      setMessage("Browser notifications enabled while the app is in the background.");
    } else {
      setMessage("Browser notifications were not allowed. In-app alerts still work.");
    }
  }

  return (
    <div>
      <p className="mb-4 flex items-start gap-2 text-xs sw-muted">
        <MonitorSmartphone size={14} className="mt-0.5 shrink-0" />
        These preferences are stored on this device. In-app alerts still show for
        the categories you leave on.
      </p>

      <ul className="space-y-3">
        {ROWS.map((row) => (
          <li key={row.key} className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <b className="block text-sm">{row.label}</b>
              <p className="mt-0.5 text-xs leading-5 sw-muted">
                {row.description}
              </p>
            </div>
            <Toggle
              checked={prefs[row.key]}
              onChange={(next) => toggle(row.key, next)}
              label={row.label}
            />
          </li>
        ))}
      </ul>

      <div
        className="mt-4 flex items-start justify-between gap-3 border-t pt-4"
        style={{ borderColor: "var(--line)" }}
      >
        <div className="min-w-0">
          <b className="flex items-center gap-2 text-sm">
            {prefs.browser ? <BellRing size={15} /> : <Bell size={15} />}
            Browser notifications
          </b>
          <p className="mt-0.5 text-xs leading-5 sw-muted">
            Show a system notification for unread budget, bill or goal alerts
            while SpendWise is in the background. Your browser will ask for
            permission.
          </p>
        </div>
        <Toggle
          checked={prefs.browser}
          onChange={toggleBrowser}
          label="Browser notifications"
        />
      </div>

      {message && (
        <p
          className="mt-3 flex items-center gap-1 text-xs"
          style={{ color: "var(--brand)" }}
          role="status"
        >
          <Check size={13} />
          {message}
        </p>
      )}
    </div>
  );
}
