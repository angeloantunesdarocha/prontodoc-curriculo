"use client";
import { createClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import type { Store } from "./Workspace";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const db =
  url && key ? createClient(url, key, { auth: { flowType: "pkce" } }) : null;
export default function Cloud({
  data,
  save,
}: {
  data: Store;
  save: (x: Store) => void;
}) {
  const [id, user] = useState("");
  const [email, set] = useState("");
  const [msg, tell] = useState("");
  useEffect(() => {
    const sub = db?.auth.onAuthStateChange((_, s) => user(s?.user.id || ""));
    return () => sub?.data.subscription.unsubscribe();
  }, []);
  if (!db)
    return (
      <p>
        Nuvem indisponível no momento. Você pode continuar salvando neste
        aparelho.
      </p>
    );
  const redirectTo = location.origin + "/?conta=1";
  async function sync(upload: boolean) {
    if (
      !db ||
      !confirm(
        upload
          ? "Substituir a cópia na nuvem pelas versões, candidaturas e notas deste aparelho?"
          : "Substituir versões, candidaturas e notas locais pela cópia na nuvem?",
      )
    )
      return;
    const table = db.from("career_workspace");
    const result = upload
      ? await table.upsert({ owner: id, payload: data })
      : await table.select("payload").eq("owner", id).single();
    if (result.error)
      return tell(
        "Não foi possível sincronizar. Verifique a conexão e se há uma cópia salva.",
      );
    if (!upload) {
      const p = result.data?.payload;
      if (
        !p ||
        !Array.isArray(p.docs) ||
        !Array.isArray(p.jobs) ||
        !Array.isArray(p.history)
      )
        return tell("Cópia inválida.");
      save(p);
    }
    tell("Cópia atualizada.");
  }
  return (
    <div className="pd-stack">
      <p>
        As versões salvas, candidaturas e notas só são transferidas ao solicitar
        uma cópia. Ao sair, os arquivos locais permanecem.
      </p>
      {id ? (
        <div className="pd-actions">
          <button onClick={() => sync(true)}>Salvar na nuvem</button>
          <button onClick={() => sync(false)}>Restaurar da nuvem</button>
          <button onClick={() => db.auth.signOut()}>Sair</button>
        </div>
      ) : (
        <>
          <input
            type="email"
            aria-label="E-mail da conta"
            value={email}
            onChange={(e) => set(e.target.value)}
          />
          <button
            className="secondary-button"
            onClick={async () => {
              const { error } = await db.auth.signInWithOtp({
                email,
                options: { emailRedirectTo: redirectTo },
              });
              tell(
                error
                  ? "Não foi possível entrar."
                  : "Confira seu e-mail neste navegador.",
              );
            }}
          >
            Receber link por e-mail
          </button>
          <button
            className="secondary-button"
            onClick={() =>
              db.auth.signInWithOAuth({
                provider: "google",
                options: { redirectTo },
              })
            }
          >
            Entrar com Google
          </button>
        </>
      )}
      <span role="status">{msg}</span>
    </div>
  );
}
