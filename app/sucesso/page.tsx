"use client";
import { useEffect, useState } from "react";
import { SITE_EMAIL } from "../site";
export default function Success() {
  const [state, set] = useState("Consultando o Mercado Pago…");
  async function check() {
    set("Consultando o Mercado Pago…");
    const q = new URLSearchParams(location.search);
    try {
      const payment = q.get("payment_id") || q.get("collection_id") || "";
      const query = new URLSearchParams({
        order: q.get("order") || "",
        payment_id: payment,
      });
      const r = await fetch("/api/orders/status?" + query, {
        cache: "no-store",
      });
      const data = await r.json();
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
  useEffect(() => {
    void check();
  }, []);
  return (
    <main className="pd-wrap">
      <h1>Seu pedido</h1>
      <p role="status">{state}</p>
      <div className="pd-actions">
        <button className="secondary-button" onClick={check}>
          Consultar novamente
        </button>
        <a className="primary-button" href="/#editor">
          Abrir currículo
        </a>
        <a className="secondary-button" href="/entrevista">
          Treinar entrevista
        </a>
        <a href={"mailto:" + SITE_EMAIL}>Falar com suporte</a>
      </div>
    </main>
  );
}
