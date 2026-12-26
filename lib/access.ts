import { accountMode, buyer, purchases } from "./orders";
import { createHmac } from "node:crypto";
import { getMercadoPagoToken, reconcilePayment } from "./mercadopago";
import { plans, type PlanId } from "./plans";

export function sign(text: string) {
  const secret = getMercadoPagoToken();
  if (!secret) throw Error("Pagamento indisponível");
  return createHmac("sha256", secret).update(text).digest("hex");
}
export function cookie(req: Request, key: string) {
  return (
    req.headers
      .get("cookie")
      ?.split(/;\s*/)
      .find((s) => s.startsWith(key + "="))
      ?.slice(key.length + 1) || ""
  );
}
export function header(key: string, value: string) {
  return (
    key +
    "=" +
    value +
    "; Max-Age=31536000; Path=/; HttpOnly; SameSite=Lax; Secure"
  );
}
export async function verified(req: Request) {
  if (accountMode()) {
    const owner = await buyer(req);
    return owner ? purchases(owner) : [];
  }
  const ids = Object.keys(plans) as PlanId[];
  const active = await Promise.all(
    ids.map(async (id) => {
      const [payment, signature] = cookie(req, "pd_" + id).split(".");
      if (!/^\d{1,24}$/.test(payment) || signature !== sign(id + "." + payment))
        return null;
      const result = await reconcilePayment(payment);
      return result?.approved && result.plan === id ? id : null;
    }),
  );
  return active.filter((x): x is PlanId => !!x);
}
