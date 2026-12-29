import { buyer, purchases } from "../../../lib/orders";
const fail = (status: number) => new Response(null, { status });
export async function POST(req: Request) {
  if (
    req.headers.get("origin") !== new URL(req.url).origin ||
    req.headers.get("content-type") !== "application/json"
  )
    return fail(403);
  if (!(Number(req.headers.get("content-length")) <= 16000)) return fail(413);
  try {
    const env = process.env.VERCEL_ENV;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.SUPABASE_SECRET_KEY?.trim();
    if (
      !key ||
      !url ||
      env !== "production" ||
      url !== "https://filmapcjdzisrprtleap.supabase.co"
    )
      return fail(503);
    const uid = await buyer(req);
    if (!uid) return fail(401);
    const d = await req.json(),
      start = d.action === "start";
    if (
      start
        ? !Array.isArray(d.questions) ||
          d.questions.length !== 12 ||
          d.questions.some(
            (q: unknown) =>
              typeof q !== "string" || !q.trim() || q.length > 900,
          )
        : d.action !== "answer" ||
          typeof d.id !== "string" ||
          !/^[-a-f0-9]{36}$/.test(d.id) ||
          !Number.isInteger(d.index) ||
          d.index < 0 ||
          d.index > 11 ||
          !Number.isInteger(d.score) ||
          d.score < 0 ||
          d.score > 100
    )
      return fail(400);
    if (
      start &&
      !(await purchases(uid)).some((p) =>
        ["interview", "journey", "vacancy"].includes(p),
      )
    )
      return fail(403);
    const res = await fetch(url + "/rest/v1/rpc/pd_paid_step", {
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
        env,
        initial: start ? d.questions : null,
        sid: start ? null : d.id,
        pos: start ? null : d.index,
        grade: start ? null : d.score,
      }),
    });
    if (!res.ok) return fail(503);
    const state = await res.json();
    if (!state) return fail(409);
    if (state.exhausted) return fail(410);
    return Response.json(state, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return fail(503);
  }
}
