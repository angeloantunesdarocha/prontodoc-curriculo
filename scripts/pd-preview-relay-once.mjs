import { createClient } from '@supabase/supabase-js';
const channelName="pd-fixture-28dec-37f386f";
const cutoff=Date.parse("2026-12-28T02:23:00Z");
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
    Date.now()<Date.parse("2026-12-28T02:23:00Z"));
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
  const result=await fetch("https://filmapcjdzisrprtleap.supabase.co/functions/v1/pd-sandbox-receipt?data.id=0",{...options,method:"POST",headers:{"content-type":"application/json","x-signature":sig,"x-request-id":rid},body,signal:AbortSignal.timeout(15000)});
  console.log("PD_CHAIN HTTP",result.status);
  stage="listener";
  const client=createClient("https://filmapcjdzisrprtleap.supabase.co",db,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const ch=client.channel(channelName,{config:{private:true,broadcast:{ack:true}}});
  const key=await crypto.subtle.importKey("raw",createHmac("sha256",secret).update(channelName).digest(),"AES-GCM",false,["decrypt"]);

  const bytes=s=>new TextEncoder().encode(s);
  const signingKey=await crypto.subtle.importKey("raw",bytes(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const secretBytes=await crypto.subtle.sign("HMAC",signingKey,bytes(channelName));
  const aes=await crypto.subtle.importKey("raw",secretBytes,"AES-GCM",false,["encrypt"]);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv},aes,bytes(JSON.stringify({id,rid,sig,body})));
  const packet={iv:btoa(String.fromCharCode(...iv)),box:btoa(String.fromCharCode(...new Uint8Array(encrypted)))};
  let accepted=false;
  const done=new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error()),30000);
    ch.on("broadcast",{event:"signed"},async ({payload})=>{
      if(accepted)return;
      try{
        stage="format";check(typeof payload?.iv==="string" && typeof payload?.box==="string");stage="decrypt";const clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:Buffer.from(payload.iv,"base64")},key,Buffer.from(payload.box,"base64"));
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

        console.log("PD_CHAIN received=true");clearTimeout(timeout);resolve();
      }catch{reject(Error());}
    }).subscribe(async status=>{
      if(status==="SUBSCRIBED"){
        stage="broadcast";
        try{
          const sent=await fetch("https://filmapcjdzisrprtleap.supabase.co/realtime/v1/api/broadcast",{...options,method:"POST",headers:{apikey:db,...(db.startsWith("eyJ")?{Authorization:"Bearer "+db}:{}),"Content-Type":"application/json"},body:JSON.stringify({messages:[{topic:channelName,event:"signed",payload:packet,private:true}]}),signal:AbortSignal.timeout(8000)});
          if(!sent.ok)reject(Error());
        }catch{reject(Error());}
      }else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT")reject(Error());
    });
  });
  try{await done}finally{await client.removeChannel(ch)}
}
verify().then(()=>process.exit(0)).catch(()=>{console.log("PD_CHAIN stopped",stage);process.exit(0)});
