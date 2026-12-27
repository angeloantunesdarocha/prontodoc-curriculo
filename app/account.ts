"use client";
import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
// Isolate preview OAuth callbacks per tab without touching normal sessions.
const isolated = typeof window !== "undefined" &&
  location.hostname === "prontodoc-curriculo-git-test-entrevista-a-ceeeea-angeloantunes1.vercel.app" &&
  new URLSearchParams(location.search).get("conta") === "1";
export const db = typeof window !== "undefined" && url && key
  ? createClient(url,key,{auth:{
      flowType:"pkce",
      ...(isolated ? {storage: window.sessionStorage, storageKey: "pd-qa-account-tab"} : {})
    }}) : null;
export async function accountFetch(path:string, options:RequestInit={}) {
  if (!path.startsWith("/api/")) throw Error("Destino inválido");
  const headers = new Headers(options.headers);
  const token = (await db?.auth.getSession())?.data.session?.access_token;
  if (token) headers.set("Authorization","Bearer "+token);
  return fetch(path,{...options,headers,redirect:"error"});
}
