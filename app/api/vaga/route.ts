import { importJob } from "../../../lib/job-source";
export const runtime = "nodejs";
let windowStart = 0,
  calls = 0;
export async function POST(req: Request) {
  if (
    req.headers.get("origin") !== new URL(req.url).origin ||
    req.headers.get("content-type") !== "application/json"
  )
    return new Response(null, { status: 403 });
  const length = Number(req.headers.get("content-length"));
  if (!length || length > 2400) return new Response(null, { status: 413 });
  if (Date.now() - windowStart > 60000) {
    windowStart = Date.now();
    calls = 0;
  }
  if (++calls > 30) return new Response(null, { status: 429 });
  try {
    const { url } = await req.json();
    if (typeof url !== "string") throw Error();
    const signal = AbortSignal.any([req.signal, AbortSignal.timeout(8000)]);
    const text = await Promise.race([
      importJob(url, signal),
      new Promise<never>((_, reject) =>
        signal.addEventListener("abort", () => reject(Error()), { once: true }),
      ),
    ]);
    return Response.json(
      { text },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if(error instanceof Error && error.message==="board_unavailable")return new Response(null,{status:410});
    return new Response(null, { status: 422 });
  }
}
