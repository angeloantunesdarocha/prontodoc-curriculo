import assert from "node:assert/strict";
import test from "node:test";
import { createHmac } from "node:crypto";
import { signedPayment, purchases, syncPayment } from "../lib/orders";
import { POST } from "../app/api/checkout/route";

test("assinatura vinculada ao pagamento e ao horário",()=>{
  const old=process.env;
  process.env={...old,MERCADO_PAGO_WEBHOOK_SECRET:"mock"};
  try {
    const req=(id:string,ts:number)=>{
      const hash=createHmac("sha256","mock").update("id:123;request-id:abc;ts:"+ts+";").digest("hex");
      return new Request("https://example.org/?data.id="+id,{headers:{"x-request-id":"abc","x-signature":"ts="+ts+",v1="+hash}});
    };
    const now=Math.floor(Date.now()/1000);
    assert.equal(signedPayment(req("123",now)),"123");
    assert.equal(signedPayment(req("124",now)),null);
    assert.equal(signedPayment(req("123",now-600)),null);
  } finally {process.env=old;}
});
test("compra vinculada, conta diferente, valor, vendedor e estorno",async()=>{
  const old=process.env, original=globalThis.fetch;
  process.env={...old,VERCEL_ENV:"production",PD_ACCOUNT_ORDERS:"enabled",MERCADO_PAGO_ACCESS_TOKEN:"mock",
    NEXT_PUBLIC_SUPABASE_URL:"https://filmapcjdzisrprtleap.supabase.co",SUPABASE_SECRET_KEY:"mock"};
  const reference="prontodoc_pdf_"+crypto.randomUUID();
  const payment={id:123,live_mode:true,collector_id:77,currency_id:"BRL",status:"approved",
    transaction_amount:4.9,transaction_amount_refunded:0,external_reference:reference,date_last_updated:new Date().toISOString()};
  const owner=crypto.randomUUID();
  let state="", unavailable=false;
  globalThis.fetch=async (input,init)=>{
    const url=String(input);
    if(url.endsWith("users/me") && unavailable) return new Response(null,{status:503});
    if(url.endsWith("users/me")) return Response.json({id:77,tags:[],site_id:"MLB"});
    if(url.endsWith("payments/123")) return Response.json(payment);
    if(url.endsWith("pd_record_attempt")) {
      state=JSON.parse(String(init?.body)).outcome;
      return new Response(null,{status:204});
    }
    assert.ok(url.includes("pd_account_orders?"));
    return Response.json((url.includes("owner=eq."+owner) || url.includes("pd_payment_attempts.payment=eq.123"))?[{reference,plan:"pdf",seller:"77",cents:490,
      pd_payment_attempts:[{payment:"123",state:"approved"}]}]:[]);
  };
  try {
    assert.equal((await POST(new Request("https://example.org",{method:"POST",body:JSON.stringify({plan:"pdf"})}))).status,401);
    assert.equal(await syncPayment("123",{owner:crypto.randomUUID(),reference}),null);
    assert.deepEqual(await purchases(owner),["pdf"]);
    assert.equal(state,"approved");
    assert.deepEqual(await purchases(crypto.randomUUID()),[]);
    unavailable=true;
    await assert.rejects(purchases(owner), /validar o vendedor/);
    assert.equal(state,"approved");
    unavailable=false;
    payment.transaction_amount=1;
    assert.deepEqual(await purchases(owner),[]);
    payment.transaction_amount=4.9;
    payment.collector_id=78;
    assert.deepEqual(await purchases(owner),[]);
    payment.collector_id=77;
    payment.transaction_amount_refunded=1;
    assert.deepEqual(await purchases(owner),[]);
    assert.equal(state,"blocked");
    for(const status of ["pending","rejected","cancelled","refunded","charged_back"]) {
      payment.status=status;
      assert.deepEqual(await purchases(owner),[]);
      assert.equal(state,status);
    }
  } finally {globalThis.fetch=original;process.env=old;}
});
