"use client";

import type { ReactNode } from "react";

import { useDashboardLayout } from "@/hooks/use-dashboard-layout";
import type { DashboardCardId } from "@/lib/dashboard-layout";

/**
 * Reorders and hides a dashboard block from the saved device layout. The
 * wrapper carries the spacing so visual order stays consistent when a block
 * moves to the top.
 */
export function DashboardSlot({
  id,
  children,
}: {
  id: DashboardCardId;
  children: ReactNode;
}) {
  const { layout } = useDashboardLayout();

  if (layout.hidden.includes(id)) return null;

  const index = layout.order.indexOf(id);

  return (
    <div className="mt-4" style={{ order: index < 0 ? 0 : index }}>
      {children}
    </div>
  );
}
