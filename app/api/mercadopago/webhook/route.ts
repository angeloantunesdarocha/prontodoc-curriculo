import { accountMode, signedPayment, syncPayment } from "../../../../lib/orders";
export async function POST(request:Request) {
  if (!accountMode()) return new Response(null,{status:404});
  const id = signedPayment(request);
  if (!id) return new Response(null,{status:401});
  try {
    await syncPayment(id);
    return Response.json({received:true});
  } catch {
    return new Response(null,{status:503});
  }
}
