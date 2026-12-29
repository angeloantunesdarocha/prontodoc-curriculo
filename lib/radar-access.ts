import type { PlanId } from "./plans";

// Only known résumé plans may remove the watermark. Interview-only access is separate.
export function resumeAccess(plans: PlanId[]) {
  return plans.some((p) =>
    ["pdf", "versions", "kit", "vacancy", "journey"].includes(p),
  );
}

// One atomic reservation per browser origin. No CV, identity or answers are stored.
export async function claimPractice(): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("prontodoc-practice", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("uses");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("uses", "readwrite");
      const store = tx.objectStore("uses");
      const read = store.get("free");
      let fresh = false;
      read.onsuccess = () => {
        if (read.result === undefined) {
          store.add(true, "free");
          fresh = true;
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve(fresh);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
