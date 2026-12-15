import { isPlanId, plans, type PlanId } from "./plans";

type MercadoPagoPayment = {
  id?: number | string;
  status?: string;
  live_mode?: boolean;
  currency_id?: string;
  external_reference?: string;
  transaction_amount?: number;
  payer?: { email?: string };
};

export function getMercadoPagoToken() {
  if (process.env.VERCEL_ENV === "preview") {
    const sandbox = process.env.MERCADO_PAGO_TEST_ACCESS_TOKEN?.trim() ?? "";
    return sandbox.startsWith("TEST-") ? sandbox : "";
  }
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim() ?? "";
  return token.startsWith("TEST-") ? "" : token;
}

export async function fetchMercadoPagoPayment(paymentId: string) {
  const token = getMercadoPagoToken();
  if (!token) throw new Error("Mercado Pago ainda não está conectado.");

  const response = await fetch(
    `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
    { cache: "no-store", headers: { Authorization: `Bearer ${token}` } },
  );
  if (!response.ok) throw new Error("Não foi possível consultar o pagamento.");
  return (await response.json()) as MercadoPagoPayment;
}

export async function reconcilePayment(paymentId: string) {
  const payment = await fetchMercadoPagoPayment(paymentId);
  const orderId = payment.external_reference?.trim() ?? "";
  const match = orderId.match(
    /^prontodoc_(pdf|versions|kit|interview|vacancy|journey)_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  );
  const planId = match?.[1];
  if (!isPlanId(planId)) return null;

  const plan = plans[planId as PlanId];
  const amountMatches =
    typeof payment.transaction_amount === "number" &&
    Math.abs(payment.transaction_amount - plan.amount) < 0.001;
  const approved =
    payment.live_mode === (process.env.VERCEL_ENV !== "preview") &&
    String(payment.id) === paymentId &&
    payment.currency_id === "BRL" &&
    payment.status === "approved" &&
    amountMatches;

  return {
    orderId,
    plan: planId as PlanId,
    approved,
    paymentStatus: payment.status ?? "unknown",
  };
}
