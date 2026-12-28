import { accountMode, signedPayment, syncPayment } from "../../../../lib/orders";
export async function POST(request:Request) {
  if (!accountMode()) return new Response(null,{status:404});
  const id = signedPayment(request);
  if (!id) return new Response(null,{status:401});
  const query = new URL(request.url).searchParams;
  if (query.getAll("data.id").length !== 1 || (id !== "0" && id.startsWith("0")))
    return new Response(null, {status:400});

  // Only the signed query ID selects this no-op. The body cannot skip a real payment.
  if (id === "0") {
    const event = await request.json().catch(() => null);
    if (query.getAll("type").some(type => type !== "payment") ||
        event?.type !== "payment" || event.live_mode !== false ||
        event.api_version !== "v1" || event.data?.id !== "0" ||
        (event.action !== "payment.created" && event.action !== "payment.updated"))
      return new Response(null, {status:400});
    return Response.json({received:true, ignored:true});
  }
  try {
    await syncPayment(id);
    return Response.json({received:true});
  } catch {
    return new Response(null,{status:503});
  }
}
