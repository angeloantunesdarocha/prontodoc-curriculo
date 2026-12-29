import { buyer } from "../../../lib/orders";
import { practiceQuestions } from "../../../lib/practice";
const fail = (status: number) => new Response(null, { status });
export async function POST(req: Request) {
  if (
    req.headers.get("origin") !== new URL(req.url).origin ||
    req.headers.get("content-type") !== "application/json"
  )
    return fail(403);
  if (Number(req.headers.get("content-length")) > 3000) return fail(413);
  try {
    const uid = await buyer(req);
    if (!uid) return fail(401);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.SUPABASE_SECRET_KEY?.trim();
    // Never use the production database from a preview, including a shared preview project.
    if (
      !key ||
      !url ||
      !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) ||
      (process.env.VERCEL_ENV === "production") !==
        (url === "https://filmapcjdzisrprtleap.supabase.co")
    )
      return fail(503);
    const data = await req.json();
    const start = data.action === "start";
    if (
      !start &&
      (data.action !== "answer" ||
        typeof data.id !== "string" ||
        !/^[-a-f0-9]{36}$/.test(data.id) ||
        !Number.isInteger(data.index) ||
        data.index < 0 ||
        data.index > 2 ||
        !Number.isInteger(data.score) ||
        data.score < 0 ||
        data.score > 100)
    )
      return fail(400);
    const r = await fetch(url + "/rest/v1/rpc/pd_step_practice", {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(6000),
      headers: {
        apikey: key,
        "Content-Type": "application/json",
        ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
      },
      body: JSON.stringify({
        uid,
        initial: start ? practiceQuestions(data.topics) : null,
        session_id: start ? null : data.id,
        expected: start ? null : data.index,
        score: start ? null : data.score,
      }),
    });
    if (!r.ok) return fail(503);
    const state = await r.json();
    if (!state) return fail(409);
    if (start && state.scores.length === 3) return fail(410);
    return Response.json(state, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return fail(503);
  }
}
