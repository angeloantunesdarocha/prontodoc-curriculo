"use client";
import { validWorkspace } from "../lib/workspace";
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
  save: (x: Store) => boolean;
}) {
  const [id, user] = useState("");
  const [email, set] = useState("");
  const [msg, tell] = useState("");
  const [options, configure] = useState({ email: false, google: false });
  const [busy, wait] = useState(false);
  useEffect(() => {
    if (db)
      fetch("/api/account-options")
        .then((r) => r.json())
        .then(configure)
        .catch(() => tell("Conexão indisponível."));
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
    wait(true);
    try {
      if (upload && !validWorkspace(data))
        return tell("Verifique os dados locais antes de enviar.");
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
        if (!validWorkspace(p))
          return tell("Cópia inválida. Seus arquivos foram mantidos.");
        if (!save(p)) return tell("Não foi possível restaurar a cópia.");
      }
      tell("Cópia atualizada.");
    } catch {
      tell("Falha na conexão. Tente novamente.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="pd-stack">
      <p>
        As versões salvas, candidaturas e notas só são transferidas ao solicitar
        uma cópia. Ao sair, os arquivos locais permanecem.
      </p>
      {id ? (
        <div className="pd-actions">
          <button disabled={busy} onClick={() => sync(true)}>
            Salvar na nuvem
          </button>
          <button disabled={busy} onClick={() => sync(false)}>
            Restaurar da nuvem
          </button>
          <button onClick={() => db.auth.signOut()}>Sair</button>
        </div>
      ) : (
        <>
          {!options.email && !options.google && (
            <p>
              Login indisponível no momento. Seus documentos locais continuam
              disponíveis.
            </p>
          )}
          {options.email && (
            <>
              {" "}
              <input
                type="email"
                aria-label="E-mail da conta"
                value={email}
                onChange={(e) => set(e.target.value)}
              />
              <button
                className="secondary-button"
                disabled={busy || !/^\S+@\S+\.\S+$/.test(email.trim())}
                onClick={async () => {
                  wait(true);
                  try {
                    const { error } = await db.auth.signInWithOtp({
                      email: email.trim(),
                      options: { emailRedirectTo: redirectTo },
                    });
                    tell(
                      error
                        ? "Não foi possível entrar."
                        : "Confira seu e-mail neste navegador.",
                    );
                  } finally {
                    wait(false);
                  }
                }}
              >
                Receber link por e-mail
              </button>
            </>
          )}
          {options.google && (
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
          )}
        </>
      )}
      <span role="status">{msg}</span>
    </div>
  );
}
