"use client";
import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
// Temporary preview check. Only a separate tab on the approved alias opts in.
function tabAuth() {
  if (location.hostname !== "prontodoc-curriculo-git-test-entrevista-a-ceeeea-angeloantunes1.vercel.app") return {};
  if (new URLSearchParams(location.search).get("isolamento") === "1") sessionStorage.setItem("pd-isolamento","1");
  return sessionStorage.getItem("pd-isolamento") === "1"
    ? { storage: sessionStorage, storageKey: "pd-isolated-session" } : {};
}
export const db = typeof window !== "undefined" && url && key
  ? createClient(url,key,{auth:{flowType:"pkce",...tabAuth()}}) : null;
export async function accountFetch(path:string, options:RequestInit={}) {
  if (!path.startsWith("/api/")) throw Error("Destino inválido");
  const headers = new Headers(options.headers);
  const token = (await db?.auth.getSession())?.data.session?.access_token;
  if (token) headers.set("Authorization","Bearer "+token);
  return fetch(path,{...options,headers,redirect:"error"});
}
