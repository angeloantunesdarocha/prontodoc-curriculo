import { plans, type PlanId } from "./plans";
import { reconcilePayment } from "./mercadopago";
import { createHmac, timingSafeEqual } from "node:crypto";

export function accountMode() {
  return process.env.VERCEL_ENV === "production" ||
    (process.env.VERCEL_ENV === "preview" && process.env.PD_ACCOUNT_ORDERS === "enabled");
}
const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
export async function buyer(req: Request): Promise<string | null> {
  const authorization = req.headers.get("authorization");
  const apikey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!authorization?.startsWith("Bearer ") || !apikey) return null;
  const r = await fetch(url()+"/auth/v1/user", {
    headers: { authorization, apikey }, cache:"no-store", redirect:"error", signal: AbortSignal.timeout(5000)
  });
  if (r.status === 401 || r.status === 403) return null;
  if (!r.ok) throw Error("Autenticação indisponível");
  const u = await r.json();
  return u.email_confirmed_at && !u.is_anonymous && /^[0-9a-f-]{36}$/.test(u.id) ? u.id : null;
}

async function db(path:string, body?:object) {
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!key || url() !== "https://filmapcjdzisrprtleap.supabase.co") throw Error("Configuração indisponível");
  const r = await fetch(url()+"/rest/v1/"+path, {
    method: body ? "POST":"GET", cache:"no-store", redirect:"error", signal: AbortSignal.timeout(5000),
    headers: { apikey:key, "Content-Type":"application/json",
      ...(key.startsWith("eyJ") ? {Authorization:"Bearer "+key} : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!r.ok) throw Error("Pedidos indisponíveis");
  if (!body) return r.json();
}
export async function register(owner:string,reference:string,plan:PlanId,seller:string) {
  await db("pd_account_orders",{owner,reference,plan,seller,environment:process.env.VERCEL_ENV,
    cents:Math.round(plans[plan].amount*100)});
}
type Order = {reference:string;plan:PlanId;seller:string;cents:number;pd_payment_attempts:{payment:string;state:string}[]};
async function rows(filters:string):Promise<Order[]> {
  return db("pd_account_orders?select=reference,plan,seller,cents,pd_payment_attempts(payment,state)&environment=eq."+process.env.VERCEL_ENV+"&"+filters);
}
export async function syncPayment(pid:string, expected?:{owner:string;reference:string}) {
  const result = await reconcilePayment(pid);
  if (!result || !result.matches || !result.updated) return null;
  const {orderId,plan,approved,paymentStatus,updated,seller} = result;
  if (expected && expected.reference !== orderId) return null;
  const [row] = await rows("reference=eq."+orderId+(expected?"&owner=eq."+expected.owner:""));
  if (!row || row.seller!==seller || row.plan!==plan || row.cents!==Math.round(plans[plan].amount*100)) return null;
  await db("rpc/pd_record_attempt",{env:process.env.VERCEL_ENV,pid,ref:orderId,
    outcome:approved?"approved":paymentStatus==="approved"?"blocked":paymentStatus,updated});
  if (!approved) return null;
  const [saved] = await rows("reference=eq."+orderId+"&pd_payment_attempts.payment=eq."+pid);
  return saved?.pd_payment_attempts.some(a=>a.payment===pid && a.state==="approved") ? plan : null;
}
export async function purchases(owner:string) {
  const orders = await rows("owner=eq."+owner+"&pd_payment_attempts.state=eq.approved&order=created_at.desc");
  const active = new Set<PlanId>();
  for (const row of orders) {
    if (active.has(row.plan)) continue;
    for (const attempt of row.pd_payment_attempts) {
      if (await syncPayment(attempt.payment,{owner,reference:row.reference})) {
        active.add(row.plan);
        break;
      }
    }
  }
  return [...active];
}
export function signedPayment(req:Request) {
  const secret=process.env.MERCADO_PAGO_WEBHOOK_SECRET?.trim();
  const id=new URL(req.url).searchParams.get("data.id");
  const rid=req.headers.get("x-request-id");
  const parts=new URLSearchParams((req.headers.get("x-signature")||"").replace(/,\s*/g,"&"));
  const ts=parts.get("ts"), sig=parts.get("v1");
  if (!secret || !id || !/^\d{1,24}$/.test(id) || !rid || !ts || !/^\d{10,13}$/.test(ts) ||
      !sig || !/^[a-f0-9]{64}$/.test(sig)) return null;
  const time=Number(ts)*(ts.length===10?1000:1);
  if (Math.abs(Date.now()-time)>300000) return null;
  const check=createHmac("sha256",secret).update("id:"+id+";request-id:"+rid+";ts:"+ts+";").digest();
  return timingSafeEqual(check,Buffer.from(sig,"hex")) ? id : null;
}

export async function previewPdf(owner: string) {
  if (process.env.VERCEL_ENV !== "preview") return null;
  const since = new Date(Date.now() - 7 * 86400000).toISOString();
  const orders = await rows("owner=eq."+owner+"&plan=eq.pdf&cents=eq.490&created_at=gte."+encodeURIComponent(since)+"&limit=2");
  if (orders.length !== 1 || !/^prontodoc_pdf_[0-9a-f-]{36}$/.test(orders[0].reference)) return null;
  return orders[0];
}
