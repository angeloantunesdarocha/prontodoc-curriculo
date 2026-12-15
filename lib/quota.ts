import { createHmac } from "node:crypto";
export async function reserve(subject: string, trial: boolean) {
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  if (!key || url !== "https://filmapcjdzisrprtleap.supabase.co") return false;
  const hash = createHmac("sha256", key).update(subject).digest("hex");
  const result = await fetch(url + "/rest/v1/rpc/reserve_pd_review", {
    method: "POST",
    headers: {
      apikey: key,
      "Content-Type": "application/json",
      ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
    },
    body: JSON.stringify({ subject_hash: hash, trial }),
    redirect: "error",
    signal: AbortSignal.timeout(4500),
  });
  if (!result.ok) throw Error("quota");
  return (await result.json()) === true;
}
