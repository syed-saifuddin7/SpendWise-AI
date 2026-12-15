"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Section } from "@/components/spendwise/ui";
import { useNotificationPreferences } from "@/hooks";
import type { SpendingAlert } from "@/lib/alerts";
import { filterAlertsByPreferences } from "@/lib/notifications";

export function AlertsCard() {
  const [alerts, setAlerts] = useState<SpendingAlert[] | null>(null);
  const { prefs } = useNotificationPreferences();

  useEffect(() => {
    let active = true;

    fetch("/api/alerts", { cache: "no-store" })
      .then((response) =>
        response.ok ? response.json() : Promise.resolve({ alerts: [] }),
      )
      .then((payload) => {
        if (!active) return;
        setAlerts(Array.isArray(payload?.alerts) ? payload.alerts : []);
      })
      .catch(() => {
        if (active) setAlerts([]);
      });

    return () => {
      active = false;
    };
  }, []);

  const color = (severity: SpendingAlert["severity"]) =>
    severity === "danger"
      ? "var(--danger)"
      : severity === "warning"
        ? "var(--warn)"
        : "var(--brand)";

  const visible = alerts ? filterAlertsByPreferences(alerts, prefs) : null;

  return (
    <Section
      title="Spending alerts"
      action={
        <span className="text-xs sw-muted">
          {visible ? `${visible.length} active` : "Loading…"}
        </span>
      }
    >
      {visible && visible.length > 0 ? (
        <div className="space-y-2">
          {visible.slice(0, 4).map((alert) => (
            <Link
              key={alert.id}
              href={alert.href}
              className="flex items-start gap-3 rounded-xl p-3 transition hover:brightness-95"
              style={{ background: "var(--bg)" }}
            >
              <AlertTriangle size={16} style={{ color: color(alert.severity) }} />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{alert.title}</span>
                <span className="block text-xs sw-muted">{alert.message}</span>
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-xl p-3" style={{ background: "var(--bg)" }}>
          <CheckCircle2 size={18} style={{ color: "var(--brand)" }} />
          <div className="min-w-0 flex-1">
            <p className="text-sm sw-muted">
              {alerts === null
                ? "Checking your budgets and bills…"
                : alerts.length > 0
                  ? "Alerts are hidden by your notification preferences."
                  : "No alerts right now. Your budgets, bills and goals look calm."}
            </p>
            {alerts !== null && alerts.length > 0 && (
              <Link
                href="/settings#notifications"
                className="mt-1 inline-block text-xs font-semibold"
                style={{ color: "var(--brand)" }}
              >
                Review notification preferences
              </Link>
            )}
          </div>
        </div>
      )}
    </Section>
  );
}
