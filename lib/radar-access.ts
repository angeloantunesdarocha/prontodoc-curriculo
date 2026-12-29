import type { PlanId } from "./plans";

// Only known résumé plans may remove the watermark. Interview-only access is separate.
export function resumeAccess(plans: PlanId[]) {
  return plans.some((p) =>
    ["pdf", "versions", "kit", "vacancy", "journey"].includes(p),
  );
}
