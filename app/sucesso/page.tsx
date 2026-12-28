"use client";
import Link from "next/link";
import { accountFetch } from "../account";
import { useEffect, useState, type FormEvent } from "react";
import { SITE_EMAIL } from "../site";
export default function Success() {
  const [state, set] = useState("Consultando o Mercado Pago…");
  const [recoveryAvailable, setRecoveryAvailable] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState("");
  const [recovering, setRecovering] = useState(false);
  async function check() {
    set("Consultando o Mercado Pago…");
    const q = new URLSearchParams(location.search);
    try {
      const payment = q.get("payment_id") || q.get("collection_id") || "";
      const query = new URLSearchParams({
        order: q.get("order") || "",
        payment_id: payment,
      });
      const r = await accountFetch("/api/orders/status?" + query, {
        cache: "no-store",
      });
      const data = await r.json();
      if (data.login) { set("Entre com a conta usada na compra e consulte Minhas compras no editor."); return; }
      if (data.account && data.approved) { set("Pagamento confirmado. A compra está vinculada à sua conta."); return; }
      setRecoveryAvailable(!data.approved && data.recoveryAvailable === true);
      if (data.approved) {
        set("Pagamento confirmado. Seu plano está disponível neste navegador.");
        try {
          localStorage.setItem(
            "pd-order-" + payment,
            JSON.stringify({
              plan: data.plan,
              date: new Date().toLocaleDateString("pt-BR"),
            }),
          );
        } catch {
          set("Pagamento confirmado. O histórico local não pôde ser salvo.");
        }
        return;
      }
    } catch {}
    set(
      "Ainda não conseguimos confirmar. Volte pelo mesmo navegador da compra. Se já pagou, não pague novamente.",
    );
  }
  async function restore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (recovering) return;
    const code = recoveryCode;
    setRecoveryCode("");
    setRecovering(true);
    set("Verificando a autorização de recuperação…");
    try {
      const q = new URLSearchParams(location.search);
      const r = await fetch("/api/orders/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order: q.get("order") || "",
          payment_id: q.get("payment_id") || q.get("collection_id") || "",
          code,
        }),
      });
      const data = await r.json();
      if (r.ok && data.restored === true) {
        await check();
        return;
      }
      if (r.status === 404) setRecoveryAvailable(false);
      set("Não foi possível recuperar a sessão. Verifique a autorização com o suporte. Não pague novamente.");
    } catch {
      set("Não foi possível recuperar a sessão. Não pague novamente.");
    } finally {
      setRecovering(false);
    }
  }
  useEffect(() => {
    const timer = setTimeout(() => void check(), 0);
    return () => clearTimeout(timer);
  }, []);
  return (
    <main className="pd-wrap">
      <h1>Seu pedido</h1>
      <p role="status">{state}</p>
      {recoveryAvailable && (
        <form onSubmit={restore} className="pd-actions">
          <label htmlFor="recovery-code">Autorização temporária de recuperação (prévia)</label>
          <input
            id="recovery-code"
            type="password"
            autoComplete="off"
            value={recoveryCode}
            onChange={(event) => setRecoveryCode(event.target.value)}
            required
            minLength={64}
            maxLength={64}
          />
          <label htmlFor="recovery-file">Ou importe o arquivo de autorização temporária</label>
          <input
            id="recovery-file"
            type="file"
            accept="text/plain,.txt"
            onChange={async (event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (!file) return;
              try {
                if (file.size !== 64) throw Error("invalid");
                const value = await file.text();
                if (!/^[a-f0-9]{64}$/.test(value)) throw Error("invalid");
                setRecoveryCode(value);
              } catch {
                setRecoveryCode("");
                set("Arquivo de autorização inválido.");
              }
            }}
          />
          <button className="secondary-button" type="submit" disabled={recovering || recoveryCode.length !== 64}>
            Recuperar compra aprovada
          </button>
        </form>
      )}
      <div className="pd-actions">
        <button className="secondary-button" onClick={check}>
          Consultar novamente
        </button>
        <Link className="primary-button" href="/#editor">
          Abrir currículo
        </Link>
        <a className="secondary-button" href="/entrevista">
          Treinar entrevista
        </a>
        <a href={"mailto:" + SITE_EMAIL}>Falar com suporte</a>
      </div>
    </main>
  );
}
