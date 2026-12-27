import { createHash, createHmac, randomUUID } from "node:crypto";
const env = process.env;
let stage = "scope";
const check = ok => { if (!ok) throw new Error("stop"); };
const options = {redirect:"error", cache:"no-store"};
async function read(url,headers) {
  const response = await fetch(url,{...options,headers,signal:AbortSignal.timeout(8000)});
  check(response.ok);
  return response.json();
}
async function verify(){
  check(env.VERCEL_ENV==="preview" && env.VERCEL_GIT_COMMIT_REF==="test/entrevista-avaliacao-preview" &&
    env.VERCEL_GIT_REPO_SLUG==="prontodoc-curriculo" && env.PD_ACCOUNT_ORDERS==="enabled" &&
    Date.now()<Date.parse("2026-12-27T14:05:00Z"));
  stage="identity";
  const token=env.VERCEL_OIDC_TOKEN;
  check(token);
  const c=JSON.parse(Buffer.from(token.split(".")[1],"base64url").toString());
  check(c.environment==="preview" && c.owner_id==="team_1jldYXTDqjdcXh0lWlCJ7LuG" &&
    c.project_id==="prj_Hbk4IrbQ7UxW8uMbM8qFo4Rf404r" && c.exp*1000>Date.now() &&
    c.aud==="https://vercel.com/angeloantunes1" &&
    c.sub==="owner:angeloantunes1:project:prontodoc-curriculo:environment:preview" &&
    ["https://oidc.vercel.com/angeloantunes1","https://oidc.vercel.com"].includes(c.iss));
  // The destination's Trusted Sources layer verifies the OIDC signature.
  stage="preview-row";
  const db=env.SUPABASE_SECRET_KEY?.trim();
  check(db && env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,"")==="https://filmapcjdzisrprtleap.supabase.co");
  const rows=await read("https://filmapcjdzisrprtleap.supabase.co/rest/v1/pd_payment_attempts?select=payment,reference,pd_account_orders!inner(seller)&environment=eq.preview&changed_at=eq.2026-12-27T03:00:04Z&state=eq.approved&pd_account_orders.environment=eq.preview&pd_account_orders.plan=eq.pdf&pd_account_orders.cents=eq.490&limit=2",{apikey:db,...(db.startsWith("eyJ")?{Authorization:"Bearer "+db}:{})});
  check(rows.length===1);
  const id=rows[0].payment,seller=rows[0].pd_account_orders.seller;
  check(/^\d+$/.test(id) && createHash("sha256").update(id+":"+seller).digest("hex")==="1d6dc09d64c92ab1625cd19f293afd0bc708020ece13dd5d67524e6c35914cb1");
  stage="seller";
  const auth={Authorization:"Bearer "+env.MERCADO_PAGO_TEST_ACCESS_TOKEN.trim()};
  const me=await read("https://api.mercadopago.com/users/me",auth);
  check(String(me.id)===seller && me.tags.includes("test_user") && me.site_id==="MLB");
  stage="payment";
  const p=await read("https://api.mercadopago.com/v1/payments/"+id,auth);
  check(String(p.id)===id && String(p.collector_id)===seller && p.status==="approved" &&
    p.transaction_amount===4.90 && p.currency_id==="BRL" && !p.transaction_amount_refunded &&
    p.external_reference===rows[0].reference && Date.parse(p.date_last_updated)===Date.parse("2026-12-27T03:00:04Z"));
  stage="delivery";
  const endpoint="https://prontodoc-curriculo-6ww6gjzo3-angeloantunes1.vercel.app/api/mercadopago/webhook?type=payment&data.id="+id;
  const secret=env.MERCADO_PAGO_WEBHOOK_SECRET?.trim();
  check(secret);
  const ts=Math.floor(Date.now()/1000), rid=randomUUID();
  const mac=createHmac("sha256",secret).update("id:"+id+";request-id:"+rid+";ts:"+ts+";").digest("hex");
  const response=await fetch(endpoint,{...options,method:"POST",signal:AbortSignal.timeout(20000),
    headers:{"x-vercel-trusted-oidc-idp-token":token,"x-request-id":rid,"x-signature":"ts="+ts+",v1="+mac,"content-type":"application/json","accept":"application/json"},
    body:JSON.stringify({type:"payment",action:"payment.created",data:{id}})});
  console.log("PD_OIDC_TEST HTTP",response.status);
  check(response.status===200 && (await response.json()).received===true);
  console.log("PD_OIDC_TEST received=true");
}
verify().catch(()=>console.log("PD_OIDC_TEST stopped",stage));
