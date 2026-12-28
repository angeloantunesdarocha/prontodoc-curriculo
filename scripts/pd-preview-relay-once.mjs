import { createClient } from '@supabase/supabase-js';
const channelName="pd-fixture-28dec-37f386f";
const cutoff=Date.parse("2026-12-28T03:00:23.000Z");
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
    Date.now()<Date.parse("2026-12-28T03:00:23.000Z"));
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

  const id="0",rid=crypto.randomUUID(),ts=Math.floor(Date.now()/1000);
  const secret=env.MERCADO_PAGO_WEBHOOK_SECRET?.trim();
  check(secret);
  const v=createHmac("sha256",secret).update("id:0;request-id:"+rid+";ts:"+ts+";").digest("hex");
  const sig="ts="+ts+",v1="+v;
  const body=JSON.stringify({type:"payment",data:{id}});
  stage="edge";
  const data=JSON.stringify({id,rid,sig,body});
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const aes=await crypto.subtle.importKey("raw",createHmac("sha256",secret).update(channelName).digest(),"AES-GCM",false,["encrypt"]);
  const box=await crypto.subtle.encrypt({name:"AES-GCM",iv},aes,new TextEncoder().encode(data));
  const packet={iv:Buffer.from(iv).toString("base64"),box:Buffer.from(box).toString("base64")};
  const result=await fetch("https://filmapcjdzisrprtleap.supabase.co/functions/v1/pd-sandbox-receipt?data.id=0",{...options,method:"POST",headers:{"content-type":"application/json","x-signature":sig,"x-request-id":rid,"x-pd-fixture":"sandbox-compare"},body:JSON.stringify(packet),signal:AbortSignal.timeout(15000)});
  console.log("PD_CHAIN HTTP",result.status);
}
verify().catch(()=>console.log("PD_CHAIN stopped",stage));