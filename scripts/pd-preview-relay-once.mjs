import { createClient } from '@supabase/supabase-js';
const channelName="pd-check-28dec-5f8155cf";
const cutoff=Date.parse("2026-12-28T03:06:00Z");
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
const env = process.env;
console.error=console.warn=()=>{};
process.on("uncaughtException",()=>{ console.log("PD_CHAIN stopped runtime");process.exit(0); });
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
    Date.now()<Date.parse("2026-12-28T03:06:00Z"));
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

  stage="listener";
  const secret=env.MERCADO_PAGO_WEBHOOK_SECRET?.trim();
  check(secret);
  const client=createClient("https://filmapcjdzisrprtleap.supabase.co",db,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const ch=client.channel(channelName,{config:{private:true,broadcast:{ack:true}}});
  const key=await crypto.subtle.importKey("raw",createHmac("sha256",secret).update(channelName).digest(),"AES-GCM",false,["decrypt"]);
  let accepted=false;
  const done=new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error()),Math.max(1,cutoff-Date.now()));
    ch.on("broadcast",{event:"signed"},async ({payload})=>{
      if(accepted)return;
      try{
        stage="decrypt";const clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:Buffer.from(payload.iv,"base64")},key,Buffer.from(payload.box,"base64"));
        stage="parse";const msg=JSON.parse(Buffer.from(clear).toString());
        stage="identifier";check(msg.id===id && /^[a-zA-Z0-9_-]{1,128}$/.test(msg.rid) && Date.now()<cutoff);
        stage="signature";const fields=new URLSearchParams(msg.sig.replace(/,\s*/g,"&"));
        const ts=fields.get("ts"),v=fields.get("v1");
        check(/^\d{10}(?:\d{3})?$/.test(ts) && Math.abs(Date.now()-Number(ts)*(ts.length===10?1000:1))<280000);
        const expected=createHmac("sha256",secret).update("id:"+id+";request-id:"+msg.rid+";ts:"+ts+";").digest();
        check(timingSafeEqual(expected,Buffer.from(v,"hex")));
        stage="body";const body=JSON.parse(msg.body);
        check(String(body.data.id)===id && body.type==="payment");
        if(accepted)return;
        accepted=true;
        stage="delivery";
        const endpoint="https://prontodoc-curriculo-cjnsd9asc-angeloantunes1.vercel.app/api/mercadopago/webhook?type=payment&data.id="+id;
        const response=await fetch(endpoint,{...options,method:"POST",signal:AbortSignal.timeout(12000),
          headers:{"x-vercel-trusted-oidc-idp-token":token,"x-request-id":msg.rid,"x-signature":msg.sig,"content-type":"application/json","accept":"application/json"},
          body:msg.body});
        console.log("PD_CHAIN HTTP",response.status);
        check(response.status===200 && (await response.json()).received===true);
        console.log("PD_CHAIN received=true");
        clearTimeout(timeout);resolve();
      }catch{if(accepted)reject(Error());else {console.log("PD_CHAIN stopped",stage);reject(Error());}}
    }).subscribe((status,e)=>{
      if(status==="SUBSCRIBED")console.log("PD_CHAIN ready",new Date().toISOString());
      if(status==="CHANNEL_ERROR"||status==="TIMED_OUT"){
        console.log("PD_CHAIN state",status, /permission|unauthorized/i.test(e?.message||"")?"permission":/partition/i.test(e?.message||"")?"partition":"other");
        reject(Error());
      }
    });
  });
  try{await done}finally{await client.removeChannel(ch)}
}
verify().then(()=>process.exit(0)).catch(()=>{console.log("PD_CHAIN stopped",stage);process.exit(0)});
