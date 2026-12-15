import "server-only";

import {
  getRecurringData,
  type RecurringItem,
} from "@/lib/data/recurring";
import { looksLikeSubscription } from "@/lib/subscriptions";

export type BillsData = {
  user: { id: string; email: string; name: string };
  currency: string;
  today: string;
  subscriptions: RecurringItem[];
  bills: RecurringItem[];
  monthlySubscriptionTotal: number;
  annualSubscriptionTotal: number;
  upcomingIn7DaysTotal: number;
  upcomingIn7DaysCount: number;
  activeSubscriptionCount: number;
  activeBillCount: number;
};

export async function getBillsData(): Promise<BillsData> {
  const recurring = await getRecurringData({});
  const activeExpenses = recurring.items.filter(
    (item) => item.isActive && item.type === "expense",
  );
  const subscriptions = activeExpenses.filter(looksLikeSubscription);
  const bills = activeExpenses.filter((item) => !looksLikeSubscription(item));
  const upcoming = activeExpenses.filter(
    (item) => item.daysUntilNext >= 0 && item.daysUntilNext <= 7,
  );

  return {
    user: recurring.user,
    currency: recurring.currency,
    today: recurring.today,
    subscriptions,
    bills,
    monthlySubscriptionTotal: subscriptions.reduce(
      (total, item) => total + item.monthlyAmount,
      0,
    ),
    annualSubscriptionTotal: subscriptions.reduce(
      (total, item) => total + item.monthlyAmount * 12,
      0,
    ),
    upcomingIn7DaysTotal: upcoming.reduce(
      (total, item) => total + item.amount,
      0,
    ),
    upcomingIn7DaysCount: upcoming.length,
    activeSubscriptionCount: subscriptions.length,
    activeBillCount: bills.length,
  };
}
