"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Bell,
  CheckCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from "lucide-react";

import { NAV_ITEMS, QuickAddMenu } from "@/features";
import {
  useEscapeKey,
  useNotificationPreferences,
  useReadAlerts,
} from "@/hooks";
import type { SpendingAlert } from "@/lib/alerts";
import {
  filterAlertsByPreferences,
  markAlertsNotified,
  markAlertsRead,
  readNotifiedAlertIds,
} from "@/lib/notifications";

import { OfflineStatus } from "./offline-status";

type ShellUser = {
  name: string;
  email: string;
};

export function Shell({
  children,
  title,
  subtitle,
  user,
}: {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  user?: ShellUser;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { setTheme, resolvedTheme } = useTheme();
  const [mobile, setMobile] = useState(false);
  const [quick, setQuick] = useState(false);
  const [alerts, setAlerts] = useState<SpendingAlert[]>([]);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [alertFilter, setAlertFilter] = useState<
    "all" | "budget" | "bills" | "goals" | "cashflow"
  >("all");
  const [search, setSearch] = useState("");
  const { prefs: notificationPrefs } = useNotificationPreferences();
  const readAlertIds = useReadAlerts();
  const quickTriggerRef = useRef<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") {
        return;
      }

      event.preventDefault();

      if (window.matchMedia("(min-width: 768px)").matches) {
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else {
        router.push("/search");
      }
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [router]);

  function openQuick(trigger: HTMLElement | null) {
    quickTriggerRef.current = trigger;
    setQuick(true);
  }

  useEscapeKey(mobile, () => setMobile(false));
  useEscapeKey(alertsOpen, () => setAlertsOpen(false));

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
  }, [pathname]);

  // Optional desktop notification while the app is in the background. It is
  // off by default and only fires for unread, non-info alerts once each.
  useEffect(() => {
    if (!notificationPrefs.browser) return;
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    if (document.visibilityState === "visible") return;

    const read = new Set(readAlertIds);
    const notified = new Set(readNotifiedAlertIds());
    const fresh = filterAlertsByPreferences(alerts, notificationPrefs)
      .filter(
        (alert) =>
          alert.severity !== "info" &&
          !read.has(alert.id) &&
          !notified.has(alert.id),
      )
      .slice(0, 3);

    if (!fresh.length) return;

    try {
      for (const alert of fresh) {
        new Notification(alert.title, {
          body: alert.message,
          tag: alert.id,
          icon: "/icon-192.png",
        });
      }
      markAlertsNotified(fresh.map((alert) => alert.id));
    } catch {
      // Some browsers block the constructor even after permission is granted.
    }
  }, [alerts, notificationPrefs, readAlertIds]);

  const displayName = user?.name || "SpendWise User";
  const displayEmail = user?.email || "Personal workspace";
  const initial = displayName.charAt(0).toUpperCase() || "S";
  const alertColor = (severity: SpendingAlert["severity"]) =>
    severity === "danger"
      ? "var(--danger)"
      : severity === "warning"
        ? "var(--warn)"
        : "var(--brand)";

  const preferenceAlerts = filterAlertsByPreferences(alerts, notificationPrefs);
  const visibleAlerts = preferenceAlerts.filter((alert) => {
    if (alertFilter === "budget") {
      return alert.kind === "budget" || alert.kind === "category";
    }
    if (alertFilter === "bills") return alert.kind === "recurring";
    if (alertFilter === "goals") return alert.kind === "goal";
    if (alertFilter === "cashflow") return alert.kind === "cashflow";
    return true;
  });
  const unreadAlerts = visibleAlerts.filter(
    (alert) => !readAlertIds.includes(alert.id),
  );
  const unreadCount = unreadAlerts.length;

  const alertTabs = [
    ["all", "All"],
    ["budget", "Budgets"],
    ["bills", "Bills"],
    ["goals", "Goals"],
    ["cashflow", "Cash flow"],
  ] as const;

  return (
    <div className="min-h-dvh md:pl-[250px]">
      <div className="sw-ambient" aria-hidden />

      <aside
        className="fixed inset-y-0 left-0 z-40 hidden w-[250px] border-r md:flex md:flex-col"
        style={{
          background:
            "linear-gradient(180deg, color-mix(in srgb, var(--brand) 5%, var(--panel)), var(--panel) 38%)",
          borderColor: "var(--line)",
        }}
      >
        <Brand />
        <nav className="flex-1 overflow-y-auto px-3 py-3">
          {NAV_ITEMS.map(([label, href, Icon], index) => {
            const active = pathname === href;

            return (
              <div key={href}>
                {index === 6 && <SectionLabel>Plan</SectionLabel>}
                {index === 10 && <SectionLabel>Tools</SectionLabel>}
                <Link
                  href={href}
                  className={`sw-nav-link mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                    active ? "sw-nav-active" : ""
                  }`}
                >
                  <Icon size={18} className={active ? "" : "opacity-80"} />
                  <span className="flex-1">{label}</span>
                  {active && (
                    <span
                      className="size-1.5 rounded-full"
                      style={{ background: "var(--brand)" }}
                    />
                  )}
                </Link>
              </div>
            );
          })}
        </nav>
        <div
          className="border-t p-3"
          style={{ borderColor: "var(--line)" }}
        >
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <div
              className="grid size-9 shrink-0 place-items-center rounded-full font-bold text-white"
              style={{
                background:
                  "linear-gradient(135deg, var(--brand), color-mix(in srgb, var(--ai) 65%, var(--brand)))",
              }}
            >
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <b className="block truncate text-sm">{displayName}</b>
              <div className="truncate text-xs sw-muted">{displayEmail}</div>
            </div>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                title="Sign out"
                className="grid size-8 place-items-center rounded-lg transition hover:-translate-y-0.5 hover:bg-black/5 hover:text-[var(--danger)] dark:hover:bg-white/10"
              >
                <LogOut size={16} />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <header
        className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b px-4 md:px-7"
        style={{
          background: "color-mix(in srgb,var(--bg) 82%,transparent)",
          backdropFilter: "blur(16px)",
          borderColor: "var(--line)",
        }}
      >
        <button
          className="transition hover:text-[var(--brand)] md:hidden"
          onClick={() => setMobile(true)}
          aria-label="Open navigation"
        >
          <Menu />
        </button>
        <div className="md:hidden">
          <Brand compact />
        </div>
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            const value = search.trim();
            router.push(
              value ? `/search?q=${encodeURIComponent(value)}` : "/search",
            );
            setSearch("");
          }}
          className="ml-auto hidden w-64 items-center gap-2 rounded-xl border px-3 py-2 text-sm transition focus-within:border-[var(--brand)] hover:border-[var(--brand)] hover:shadow-sm md:flex"
          style={{ borderColor: "var(--line)", background: "var(--panel)" }}
        >
          <Search size={16} className="shrink-0 sw-muted" />
          <input
            ref={searchInputRef}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search everything..."
            aria-label="Search everything"
            className="min-w-0 flex-1 bg-transparent outline-none"
          />
          <kbd className="text-xs sw-muted">⌘K</kbd>
        </form>

        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <Link
            href="/search"
            aria-label="Search"
            className="grid size-9 place-items-center rounded-xl border transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:text-[var(--brand)] md:hidden"
            style={{ borderColor: "var(--line)", background: "var(--panel)" }}
          >
            <Search size={17} />
          </Link>

          <div className="relative">
            <button
              onClick={() => setAlertsOpen((open) => !open)}
              className="relative grid size-9 place-items-center rounded-xl border transition hover:-translate-y-0.5 hover:border-[var(--brand)]"
              style={{ borderColor: "var(--line)", background: "var(--panel)" }}
              aria-label={`Notifications (${unreadCount} unread)`}
              aria-expanded={alertsOpen}
              aria-haspopup="dialog"
            >
              <Bell size={17} />
              {unreadCount > 0 && (
                <span
                  className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full px-1 text-[10px] font-bold leading-4 text-white"
                  style={{ background: "var(--danger)" }}
                >
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>
            {alertsOpen && (
              <div
                role="dialog"
                aria-label="Notifications"
                className="absolute right-0 top-12 z-50 w-[min(23rem,calc(100vw-2rem))] rounded-2xl border p-3 shadow-xl"
                style={{ borderColor: "var(--line)", background: "var(--panel)" }}
              >
                <div className="mb-2 flex items-center justify-between gap-2 px-1">
                  <b className="text-sm">Notifications</b>
                  <div className="flex items-center gap-2">
                    <span className="text-xs sw-muted">{unreadCount} unread</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          markAlertsRead(visibleAlerts.map((alert) => alert.id))
                        }
                        className="flex items-center gap-1 text-xs font-semibold"
                        style={{ color: "var(--brand)" }}
                      >
                        <CheckCheck size={13} />
                        Mark all read
                      </button>
                    )}
                  </div>
                </div>

                <div className="mb-2 flex flex-wrap gap-1">
                  {alertTabs.map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setAlertFilter(value)}
                      className="rounded-full px-2.5 py-1 text-[11px] font-semibold transition"
                      style={
                        alertFilter === value
                          ? { background: "var(--brand-soft)", color: "var(--brand)" }
                          : { color: "var(--muted)" }
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="max-h-80 space-y-2 overflow-y-auto">
                  {visibleAlerts.length === 0 ? (
                    <p className="px-1 py-6 text-center text-sm sw-muted">
                      {alerts.length === 0
                        ? "No spending alerts right now. You're all caught up."
                        : preferenceAlerts.length === 0
                          ? "No notifications match your preferences."
                          : "No notifications match this filter."}
                    </p>
                  ) : (
                    visibleAlerts.slice(0, 12).map((alert) => {
                      const read = readAlertIds.includes(alert.id);

                      return (
                        <Link
                          key={alert.id}
                          href={alert.href}
                          onClick={() => {
                            markAlertsRead([alert.id]);
                            setAlertsOpen(false);
                          }}
                          className="block rounded-xl p-3 transition hover:brightness-95"
                          style={{
                            background: read ? "transparent" : "var(--bg)",
                            border: read
                              ? "1px solid var(--line)"
                              : "1px solid transparent",
                          }}
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className="size-2 shrink-0 rounded-full"
                              style={{ background: alertColor(alert.severity) }}
                            />
                            <b
                              className={`text-sm ${read ? "sw-muted" : ""}`}
                            >
                              {alert.title}
                            </b>
                            {!read && (
                              <span
                                className="ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                                style={{
                                  background: "var(--brand-soft)",
                                  color: "var(--brand)",
                                }}
                              >
                                New
                              </span>
                            )}
                          </span>
                          <span className="mt-1 block text-xs leading-5 sw-muted">
                            {alert.message}
                          </span>
                        </Link>
                      );
                    })
                  )}
                </div>

                <Link
                  href="/settings#notifications"
                  onClick={() => setAlertsOpen(false)}
                  className="mt-2 flex items-center justify-center gap-2 rounded-xl border py-2 text-xs font-semibold transition hover:border-[var(--brand)] hover:text-[var(--brand)]"
                  style={{ borderColor: "var(--line)" }}
                >
                  <SlidersHorizontal size={13} />
                  Notification preferences
                </Link>
              </div>
            )}
          </div>
        <button
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          className="grid size-9 place-items-center rounded-xl border transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:text-[var(--brand)]"
          style={{ borderColor: "var(--line)", background: "var(--panel)" }}
          aria-label="Toggle theme"
        >
          <span className="dark:hidden">
            <Moon size={17} />
          </span>
          <span className="hidden dark:block">
            <Sun size={17} />
          </span>
        </button>
        </div>
      </header>

      <OfflineStatus />

      <main className="relative z-10 mx-auto max-w-[1500px] p-4 pb-[calc(7rem+env(safe-area-inset-bottom))] md:p-7">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div className="sw-enter">
            <h1 className="sw-gradient-text text-2xl font-bold tracking-tight md:text-3xl">
              {title}
            </h1>
            {subtitle && <p className="mt-1 sw-muted">{subtitle}</p>}
          </div>
          <form action="/auth/signout" method="post" className="md:hidden">
            <button
              type="submit"
              className="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm"
              style={{ borderColor: "var(--line)", background: "var(--panel)" }}
            >
              <LogOut size={16} />
              Sign out
            </button>
          </form>
        </div>
        {children}
      </main>

      <button
        onClick={(event) => openQuick(event.currentTarget)}
        className="sw-fab fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-5 z-30 grid size-14 place-items-center rounded-full text-white shadow-lg md:bottom-7 md:right-7"
        style={{ background: "var(--brand)" }}
        aria-label="Quick add"
        aria-haspopup="dialog"
        aria-expanded={quick}
        title="Quick add"
      >
        <Plus />
      </button>

      <div
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
        style={{ background: "var(--panel)", borderColor: "var(--line)" }}
      >
        {(
          [
            ["Home", "/dashboard", LayoutDashboard],
            ["Money", "/transactions", ArrowLeftRight],
            ["", "#", Plus],
            ["AI", "/ai", Sparkles],
            ["More", "#more", Menu],
          ] as const
        ).map(([label, href, Icon], index) => (
          <Link
            key={index}
            href={href}
            onClick={
              index === 2
                ? (event) => {
                    event.preventDefault();
                    openQuick(event.currentTarget);
                  }
                : index === 4
                  ? (event) => {
                      event.preventDefault();
                      setMobile(true);
                    }
                  : undefined
            }
            className="flex flex-col items-center gap-1 text-[10px]"
            style={
              pathname === href
                ? { color: "var(--brand)" }
                : { color: "var(--muted)" }
            }
          >
            <span
              className={
                index === 2
                  ? "-mt-6 grid size-12 place-items-center rounded-full text-white"
                  : ""
              }
              style={index === 2 ? { background: "var(--brand)" } : undefined}
            >
              <Icon size={20} />
            </span>
            {label}
          </Link>
        ))}
      </div>

      {mobile && (
        <div
          className="fixed inset-0 z-50 bg-black/40 md:hidden"
          onClick={() => setMobile(false)}
        >
          <aside
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="h-full w-[85%] max-w-xs overflow-y-auto p-3"
            style={{ background: "var(--panel)" }}
          >
            <div className="flex items-center justify-between">
              <Brand />
              <button onClick={() => setMobile(false)} aria-label="Close">
                <X />
              </button>
            </div>
            <Link
              href="/search"
              onClick={() => setMobile(false)}
              className="mb-2 flex items-center gap-3 rounded-xl border px-3 py-3 text-sm font-semibold"
              style={{ borderColor: "var(--line)", background: "var(--bg)" }}
            >
              <Search size={18} className="sw-muted" />
              Search everything
            </Link>

            {NAV_ITEMS.map(([label, href, Icon], index) => (
              <div key={href}>
                {index === 6 && <SectionLabel>Plan</SectionLabel>}
                {index === 10 && <SectionLabel>Tools</SectionLabel>}
                <Link
                  href={href}
                  onClick={() => setMobile(false)}
                  className={`sw-nav-link flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium ${
                    pathname === href ? "sw-nav-active" : ""
                  }`}
                >
                  <Icon size={18} className={pathname === href ? "" : "opacity-80"} />
                  <span className="flex-1">{label}</span>
                  {pathname === href && (
                    <span
                      className="size-1.5 rounded-full"
                      style={{ background: "var(--brand)" }}
                    />
                  )}
                </Link>
              </div>
            ))}

            <div
              className="mt-3 flex items-center gap-3 rounded-xl border p-3"
              style={{ borderColor: "var(--line)", background: "var(--bg)" }}
            >
              <div
                className="grid size-9 shrink-0 place-items-center rounded-full font-bold text-white"
                style={{
                  background:
                    "linear-gradient(135deg, var(--brand), color-mix(in srgb, var(--ai) 65%, var(--brand)))",
                }}
              >
                {initial}
              </div>
              <div className="min-w-0 flex-1">
                <b className="block truncate text-sm">{displayName}</b>
                <div className="truncate text-xs sw-muted">{displayEmail}</div>
              </div>
              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  title="Sign out"
                  aria-label="Sign out"
                  className="grid size-9 place-items-center rounded-lg border"
                  style={{ borderColor: "var(--line)", color: "var(--danger)" }}
                >
                  <LogOut size={16} />
                </button>
              </form>
            </div>
          </aside>
        </div>
      )}

      <QuickAddMenu
        open={quick}
        onClose={() => setQuick(false)}
        triggerRef={quickTriggerRef}
      />
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-3 pb-2 pt-4 text-[11px] font-bold uppercase tracking-widest sw-muted">
      {children}
    </p>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={
        compact
          ? "flex items-center gap-2"
          : "flex h-16 items-center gap-2.5 px-4"
      }
    >
      <div
        className="sw-glow grid size-9 place-items-center rounded-xl text-lg font-black text-white"
        style={{
          background:
            "linear-gradient(135deg, var(--brand), color-mix(in srgb, var(--ai) 60%, var(--brand)))",
        }}
      >
        S
      </div>
      {!compact && (
        <div>
          <div className="font-bold">
            SpendWise <span style={{ color: "var(--ai)" }}>AI</span>
          </div>
          <div className="text-[10px] uppercase tracking-widest sw-muted">
            Personal Finance
          </div>
        </div>
      )}
    </div>
  );
}
