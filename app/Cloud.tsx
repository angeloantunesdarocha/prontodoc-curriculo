"use client";
import { needsStableLogin, stablePreview } from "../lib/login-origin";
import { sameWorkspace, validWorkspace } from "../lib/workspace";
import { db as client } from "./account";
const db = client;
import { useEffect, useState, useRef } from "react";
import type { Store } from "./Workspace";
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
  const [options, configure] = useState({ email: false, google: false, previewOnly: false });
  const [busy, wait] = useState(false);
  const [pending, ask] = useState<"upload" | "restore" | null>(null);
  const owner = useRef("");
  const running = useRef(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    if (db)
      fetch("/api/account-options")
        .then((r) => r.json())
        .then(configure)
        .catch(() => tell("Conexão indisponível."));
    const sub = db?.auth.onAuthStateChange((_, s) => {
      const next = s?.user.id || "";
      if (owner.current !== next) {
        owner.current = next;
        active.current?.abort();
        ask(null);
        tell("");
        user(next);
      }
    });
    return () => {
      active.current?.abort();
      sub?.data.subscription.unsubscribe();
    };
  }, []);
  if (!db)
    return (
      <p>
        Nuvem indisponível no momento. Você pode continuar salvando neste
        aparelho.
      </p>
    );
  const redirectTo = location.origin + "/?conta=1";
  function prepare(action: "upload" | "restore") {
    tell("");
    if (action === "upload") {
      if (!validWorkspace(data))
        return tell("Dados locais inválidos. A cópia na nuvem foi preservada.");
      if (!data.docs.length && !data.jobs.length && !data.history.length)
        return tell(
          "Nada para enviar. Use Salvar versão antes de enviar o currículo.",
        );
    }
    ask(action);
  }
  async function sync() {
    if (!db || !pending || !id || owner.current !== id || running.current)
      return;
    const upload = pending === "upload";
    running.current = true;
    wait(true);
    ask(null);
    const controller = new AbortController();
    active.current = controller;
    const timer = setTimeout(() => controller.abort(), 20000);
    tell(upload ? "Salvando na nuvem…" : "Buscando sua cópia…");
    const uncertain =
      "Não foi possível confirmar a gravação. Mantenha os dados neste aparelho e tente novamente.";
    try {
      const table = db.from("career_workspace");
      if (upload) {
        const result = await table
          .upsert({ owner: id, payload: data }, { onConflict: "owner" })
          .abortSignal(controller.signal);
        if (owner.current !== id) return;
        if (result.error) return tell(uncertain);
        tell("Conferindo a cópia salva…");
      }
      const result = await table
        .select("payload")
        .eq("owner", id)
        .abortSignal(controller.signal)
        .maybeSingle();
      if (owner.current !== id) return;
      if (result.error || controller.signal.aborted)
        return tell(
          upload
            ? uncertain
            : "Não foi possível consultar a nuvem. Seus arquivos locais foram mantidos.",
        );
      const copy = result.data?.payload;
      if (upload) {
        if (!sameWorkspace(data, copy)) return tell(uncertain);
        return tell(
          "Cópia salva e verificada na nuvem. Versões de currículo confirmadas: " +
            data.docs.length +
            ".",
        );
      }
      if (!result.data) return tell("Nenhuma cópia encontrada nesta conta.");
      if (
        !validWorkspace(copy) ||
        !(copy.docs.length || copy.jobs.length || copy.history.length)
      )
        return tell(
          "Cópia vazia ou inválida. Seus arquivos locais foram mantidos.",
        );
      if (!save(copy))
        return tell("Não foi possível restaurar a cópia neste aparelho.");
      tell("Cópia restaurada neste aparelho.");
    } catch {
      if (owner.current === id)
        tell(
          upload
            ? uncertain
            : "Falha na restauração. Confira a conexão e tente novamente.",
        );
    } finally {
      clearTimeout(timer);
      active.current = null;
      running.current = false;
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
        pending ? (
          <section
            role="group"
            aria-label="Confirmar sincronização"
            style={{
              background: "#eef6ff",
              color: "#17345c",
              padding: 16,
              borderRadius: 14,
            }}
          >
            <strong>
              {pending === "upload"
                ? "Substituir a cópia na nuvem?"
                : "Substituir os dados deste aparelho?"}
            </strong>
            <p>
              {pending === "upload"
                ? "A cópia anterior será substituída pelas versões, candidaturas e notas salvas neste aparelho. O rascunho não será enviado."
                : "As versões, candidaturas e notas locais serão substituídas pela cópia desta conta."}
            </p>
            {pending === "upload" && (
              <p>
                Versões de currículo: {data.docs.length} · Candidaturas:{" "}
                {data.jobs.length} · Entrevistas: {data.history.length}
              </p>
            )}
            <div className="pd-actions">
              <button type="button" className="primary-button" onClick={sync}>
                {pending === "upload"
                  ? "Confirmar salvamento"
                  : "Confirmar restauração"}
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  ask(null);
                  tell("Operação cancelada. Nenhum dado foi alterado.");
                }}
              >
                Cancelar
              </button>
            </div>
          </section>
        ) : (
          <div className="pd-actions" aria-busy={busy}>
            <button
              type="button"
              disabled={busy}
              onClick={() => prepare("upload")}
            >
              Salvar na nuvem
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => prepare("restore")}
            >
              Restaurar da nuvem
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => db.auth.signOut()}
            >
              Sair
            </button>
          </div>
        )
      ) : needsStableLogin(location.origin, options.previewOnly) ? (
        <>
          <p>Para entrar na conta, use a prévia estável. O rascunho local fica nesta aba.</p>
          <a className="secondary-button" href={stablePreview + "/?conta=1#documentos"}
             target="_blank" rel="noopener noreferrer">
            Abrir conta na prévia estável
          </a>
        </>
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
      <span
        role="status"
        aria-live="polite"
        aria-atomic="true"
        style={
          msg
            ? {
                display: "block",
                background: "#eaf4ff",
                color: "#113d6b",
                padding: 14,
                borderRadius: 12,
                fontWeight: 700,
              }
            : undefined
        }
      >
        {msg}
      </span>
    </div>
  );
}
