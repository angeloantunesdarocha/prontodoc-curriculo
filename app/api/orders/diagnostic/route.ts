import { getMercadoPagoToken, verifySeller, reconcilePayment } from "../../../../lib/mercadopago";
import { isPlanId, plans } from "../../../../lib/plans";

// Temporary read-only diagnostic, accessible only in a protected Preview deployment.
// Never issue access cookies or return identifiers, credentials, or personal data.
export async function GET(req: Request) {
  const out = (body: object, status = 200) =>
    Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
  if (process.env.VERCEL_ENV !== "preview") return out({ available: false }, 404);
  const q = new URL(req.url).searchParams;
  const order = q.get("order") || "";
  const paymentId = q.get("payment_id") || "";
  const plan = order.match(/^prontodoc_([a-z]+)_[a-f0-9-]{36}$/)?.[1];
  if (!isPlanId(plan) || !/^\d{1,24}$/.test(paymentId)) return out({ validInput: false }, 400);
  const token = getMercadoPagoToken();
  if (!token) return out({ testTokenConfigured: false }, 503);
  try {
    const seller = await verifySeller(token, true);
    if (!seller) return out({ testSellerVerified: false }, 403);
    const response = await fetch("https://api.mercadopago.com/v1/payments/" + encodeURIComponent(paymentId), {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
      headers: { Authorization: "Bearer " + token },
    });
    if (!response.ok) return out({ paymentApiStatus: response.status }, 502);
    const p = await response.json();
    const orderMatches = p.external_reference === order;
    const idMatches = String(p.id) === paymentId;
    if (!orderMatches || !idMatches) return out({ orderMatches, idMatches });
    const reconciled = await reconcilePayment(paymentId);
    return out({
      reconciledApproved: reconciled?.approved === true && reconciled.orderId === order,
      testSellerVerified: true,
      orderMatches, idMatches,
      collectorMatches: String(p.collector_id) === seller,
      collectorPresent: p.collector_id != null,
      liveMode: typeof p.live_mode === "boolean" ? p.live_mode : null,
      modeMatches: p.live_mode === false,
      currencyMatches: p.currency_id === "BRL",
      statusApproved: p.status === "approved",
      amountMatches: typeof p.transaction_amount === "number" && Math.abs(p.transaction_amount - plans[plan].amount) < 0.001,
    });
  } catch {
    return out({ diagnosticUnavailable: true }, 503);
  }
}
