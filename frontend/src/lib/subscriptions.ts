/**
 * Subscriptions are recurring expense plans whose name reads like a service.
 * Keeping this derived avoids a schema migration and keeps the user's existing
 * `Rentals` and `Games` plans untouched.
 */
const SUBSCRIPTION_PATTERN =
  /netflix|spotify|prime|google one|icloud|adobe|disney|hulu|youtube|chatgpt|dropbox|subscription|membership|premium|cloud|studio|pass\b/i;

export type SubscriptionCandidate = {
  name: string;
  category: string;
  frequency: string | null | undefined;
  type: string | null | undefined;
};

export function looksLikeSubscription(plan: SubscriptionCandidate) {
  if (plan.type !== "expense") return false;
  if (SUBSCRIPTION_PATTERN.test(plan.name)) return true;

  return (
    (plan.frequency === "monthly" || plan.frequency === "yearly") &&
    /\b(app|plan|plus|pro|membership|access)\b/i.test(plan.name)
  );
}
