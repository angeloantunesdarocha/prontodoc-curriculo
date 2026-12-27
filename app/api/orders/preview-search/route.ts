import { accountMode, buyer, previewPdf } from "../../../../lib/orders";
import { getMercadoPagoToken, verifySeller } from "../../../../lib/mercadopago";

export async function GET(req: Request) {
  const reply = (message: string, status = 200) =>
    Response.json({ message }, { status, headers: { "Cache-Control": "private, no-store" } });
  if (process.env.VERCEL_ENV !== "preview" || !accountMode() ||
      process.env.VERCEL_GIT_COMMIT_REF !== "test/entrevista-avaliacao-preview")
    return reply("Indisponível", 404);
  try {
    const owner = await buyer(req);
    if (!owner) return reply("Entre na conta.", 401);
    const order = await previewPdf(owner);
    if (!order) return reply("Não foi possível identificar um único pedido recente.", 409);
    const token = getMercadoPagoToken();
    if (!token || await verifySeller(token, true) !== order.seller)
      return reply("Vendedor de teste não confirmado.", 403);
    const url = new URL("https://api.mercadopago.com/v1/payments/search");
    url.searchParams.set("external_reference", order.reference);
    const response = await fetch(url, {headers:{Authorization:"Bearer "+token},
      cache:"no-store", redirect:"error", signal:AbortSignal.timeout(10000)});
    if (!response.ok) return reply("Consulta recusada pelo provedor.", 502);
    const { results, paging } = await response.json();
    if (!Array.isArray(results) || results.length !== paging?.total ||
        !results.every(p => p.external_reference === order.reference &&
          String(p.collector_id) === order.seller && p.currency_id === "BRL" &&
          p.transaction_amount === 4.9)) return reply("Resultado inconclusivo.", 502);
    if (!results.length) return reply("Mercado Pago · Vendedor de teste confirmado. Nenhum pagamento encontrado para este pedido de PDF.");
    const approved = results.filter(p => p.status === "approved" && !p.transaction_amount_refunded);
    return reply("Mercado Pago · Pagamentos encontrados: "+results.length+". Aprovados sem estorno: "+approved.length+".");
  } catch {
    return reply("Consulta temporariamente indisponível.", 503);
  }
}
