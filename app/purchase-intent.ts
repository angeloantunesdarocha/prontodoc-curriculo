import { isPlanId, type PlanId } from "../lib/plans";

// Only a short-lived UI selection. Never an entitlement or an automatic order.
const key = "pd-pending-plan";
export function rememberPlan(plan: PlanId | null) {
  try {
    if (plan) localStorage.setItem(key, JSON.stringify({plan, time:Date.now()}));
    else localStorage.removeItem(key);
  } catch { /* The current page still holds the selection. */ }
}
export function readPlan(): PlanId | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    const age = Date.now() - saved?.time;
    return isPlanId(saved?.plan) && age >= 0 && age < 30 * 60_000 ? saved.plan : null;
  } catch { return null; }
}
