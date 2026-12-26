import { header, sign } from "../../../../lib/access";
import { reconcilePayment } from "../../../../lib/mercadopago";
import { matchesPreviewRecoveryGrant, previewRecoveryGrant } from "../../../../lib/preview-recovery";

export async function POST(req: Request) {
  const respond = (status: number, restored = false) =>
    Response.json({ restored }, { status, headers: { "Cache-Control": "private, no-store" } });
  if (!previewRecoveryGrant()) return respond(404);
  const origin = new URL(req.url);
  if (origin.protocol !== "https:" || !/^prontodoc-curriculo-[a-z0-9-]+\.vercel\.app$/.test(origin.hostname) ||
      req.headers.get("origin") !== origin.origin ||
      !req.headers.get("content-type")?.startsWith("application/json")) return respond(403);
  try {
    const payload = await req.json() as { order?: unknown; payment_id?: unknown; code?: unknown };
    const { order, payment_id, code } = payload;
    if (typeof order !== "string" || !/^prontodoc_[a-z]+_[a-f0-9-]{36}$/.test(order) ||
        typeof payment_id !== "string" || !/^\d{1,24}$/.test(payment_id) ||
        typeof code !== "string" ||
        !matchesPreviewRecoveryGrant(order, payment_id, code)) return respond(403);
    // Reconcile with Mercado Pago; never trust the callback parameters or create a payment.
    const result = await reconcilePayment(payment_id);
    if (!result || !result.approved || result.orderId !== order ||
        !matchesPreviewRecoveryGrant(order, payment_id, code)) return respond(403);
    // Restore only the original signed order proof. The existing status endpoint
    // independently reconciles the payment again and issues the plan cookie.
    return Response.json({ restored: true }, { headers: {
      "Cache-Control": "private, no-store",
      "Set-Cookie": header(order, sign(order)),
    }});
  } catch { return respond(503); }
}
