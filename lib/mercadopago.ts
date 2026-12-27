import { isPlanId, plans, type PlanId } from "./plans";

type MercadoPagoPayment = {
  id?: number | string;
  status?: string;
  live_mode?: boolean;
  collector_id?: number | string;
  currency_id?: string;
  external_reference?: string;
  transaction_amount?: number;
  date_last_updated?: string;
  transaction_amount_refunded?: number;
  payer?: { email?: string };
};

export function getMercadoPagoToken() {
  if (process.env.VERCEL_ENV === "preview") {
    const sandbox = process.env.MERCADO_PAGO_TEST_ACCESS_TOKEN?.trim() ?? "";
    return /^(?:APP_USR|TEST)-[a-zA-Z0-9_-]+$/.test(sandbox) ? sandbox : "";
  }
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim() ?? "";
  return token.startsWith("TEST-") ? "" : token;
}

// Os dois ambientes podem usar APP_USR. O prefixo não identifica o vendedor.
export async function verifySeller(token: string, sandbox: boolean) {
  const res = await fetch("https://api.mercadopago.com/users/me", {
    headers: { Authorization: "Bearer " + token },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw Error("Não foi possível validar o vendedor.");
  const { id, tags, site_id } = await res.json();
  if (
    !Array.isArray(tags) ||
    tags.includes("test_user") !== sandbox ||
    site_id !== "MLB" ||
    !/^[1-9][0-9]*$/.test(String(id))
  )
    return null;
  return String(id);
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
  // A sandbox transaction created with a test seller's APP_USR token can
  // be marked live_mode=true by Checkout Pro. Trust the verified test seller
  // and collector identity, not the mode flag alone, only in Preview.
  const sandbox = process.env.VERCEL_ENV === "preview";
  const seller = sandbox || process.env.VERCEL_ENV === "production"
    ? await verifySeller(getMercadoPagoToken(), sandbox)
    : null;
  const modeMatches = sandbox
    ? typeof payment.live_mode === "boolean" &&
      !!seller &&
      String(payment.collector_id) === seller
    : payment.live_mode === true;
  const matches =
    modeMatches &&
    (process.env.VERCEL_ENV !== "production" || (!!seller && String(payment.collector_id) === seller)) &&
    String(payment.id) === paymentId &&
    payment.currency_id === "BRL" &&
    amountMatches;

  return {
    orderId,
    plan: planId as PlanId,
    seller, matches, updated: payment.date_last_updated,
    approved: matches && payment.status === "approved" && (payment.transaction_amount_refunded ?? 0) === 0,
    paymentStatus: payment.status ?? "unknown",
  };
}
