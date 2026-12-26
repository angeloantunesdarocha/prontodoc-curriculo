import { accountMode, buyer, register } from "../../../lib/orders";
import { header, sign } from "../../../lib/access";
import { getMercadoPagoToken, verifySeller } from "../../../lib/mercadopago";
import { isPlanId, plans, SITE_URL, type PlanId } from "../../../lib/plans";

export async function POST(request: Request) {
  try {
    const sandbox = process.env.VERCEL_ENV === "preview";
    const requested = new URL(request.url).hostname;
    const host = requested === process.env.VERCEL_BRANCH_URL
      ? requested : process.env.VERCEL_URL || "";
    const origin = sandbox ? "https://" + host : SITE_URL;
    if (
      sandbox &&
      (!getMercadoPagoToken() ||
        !/^prontodoc-curriculo-[a-z0-9-]+\.vercel\.app$/.test(host) ||
        new URL(request.url).origin !== origin)
    )
      return Response.json(
        {
          error:
            "Compras reais desativadas. A homologação requer um token de teste e o endereço exato da prévia.",
        },
        { status: 403 },
      );
    const payload = (await request.json()) as {
      plan?: unknown;
      email?: unknown;
    };
    if (!isPlanId(payload.plan)) {
      return Response.json({ error: "Plano inválido." }, { status: 400 });
    }

    const planId: PlanId = payload.plan;
    const plan = plans[planId];
    if (process.env.VERCEL_ENV === "production" && process.env.PD_ACCOUNT_ORDERS !== "enabled")
      return Response.json({error:"Compras ainda indisponíveis."},{status:503});
    const owner = accountMode() ? await buyer(request) : null;
    if (accountMode() && !owner)
      return Response.json({error:"Entre em Conta e nuvem no editor antes de comprar."},{status:401});
    if (owner && !process.env.MERCADO_PAGO_WEBHOOK_SECRET?.trim())
      return Response.json({error:"Compras temporariamente indisponíveis."},{status:503});
    const token = getMercadoPagoToken();
    if (!token)
      return Response.json(
        { error: "Pagamento indisponível" },
        { status: 503 },
      );
    const seller = await verifySeller(token, sandbox);
    if (!seller)
      return Response.json(
        {
          error: sandbox
            ? "Não foi possível confirmar o vendedor de teste do Mercado Pago. Nenhuma compra foi iniciada."
            : "Não foi possível confirmar o vendedor. Tente novamente mais tarde.",
        },
        { status: 403 },
      );
    const orderId = `prontodoc_${payload.plan}_${crypto.randomUUID()}`;

    if (owner) await register(owner,orderId,planId,seller);
    const preferenceResponse = await fetch(
      "https://api.mercadopago.com/checkout/preferences",
      {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(10000),
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "X-Idempotency-Key": orderId,
        },
        body: JSON.stringify({
          items: [
            {
              id: payload.plan,
              title: plan.title,
              description: plan.description,
              quantity: 1,
              currency_id: "BRL",
              unit_price: plan.amount,
            },
          ],

          external_reference: orderId,
          metadata: { order_id: orderId, plan: payload.plan },
          back_urls: {
            success: `${origin}/sucesso?order=${orderId}`,
            pending: `${origin}/sucesso?order=${orderId}&pending=1`,
            failure: `${origin}/?pagamento=cancelado#precos`,
          },
          auto_return: "approved",
          notification_url: sandbox && !owner
            ? undefined
            : `${origin}/api/mercadopago/webhook`,
          statement_descriptor: "PRONTODOC",
        }),
      },
    );

    if (!preferenceResponse.ok) {
      return Response.json(
        {
          error:
            "Não foi possível abrir o pagamento. Tente novamente em instantes.",
        },
        { status: 502 },
      );
    }

    const preference = (await preferenceResponse.json()) as {
      id?: string;
      init_point?: string;
      collector_id?: string | number;
    };
    const checkoutUrl = preference.init_point;
    if (
      String(preference.collector_id) !== seller ||
      !checkoutUrl ||
      new URL(checkoutUrl).origin !== "https://www.mercadopago.com.br"
    )
      return Response.json(
        { error: "O ambiente do checkout não corresponde ao site." },
        { status: 502 },
      );

    return Response.json(
      {
        mode: sandbox ? "sandbox" : "checkout_pro",
        orderId,
        checkoutUrl,
      },
      owner ? {} : { headers: { "Set-Cookie": header(orderId, sign(orderId)) } },
    );
  } catch {
    console.error("Checkout indisponível");
    return Response.json(
      { error: "Não foi possível iniciar o pagamento. Tente novamente." },
      { status: 500 },
    );
  }
}
