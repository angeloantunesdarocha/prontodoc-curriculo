import { accountMode, buyer, syncPayment } from "../../../../lib/orders";
import { reconcilePayment } from "../../../../lib/mercadopago";
import { cookie, header, sign } from "../../../../lib/access";
import { previewRecoveryGrant } from "../../../../lib/preview-recovery";
export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const order = query.get("order") || "";
  const payment = query.get("payment_id") || "";
  if (
    !/^prontodoc_[a-z]+_[a-f0-9-]{36}$/.test(order) ||
    !/^\d{1,24}$/.test(payment)
  )
    return Response.json({ approved: false }, { status: 400 });
  try {
    if (accountMode()) {
      const owner = await buyer(req);
      if (!owner) return Response.json({approved:false,login:true},{status:401});
      const plan = await syncPayment(payment,{owner,reference:order});
      return Response.json({approved:!!plan,plan,account:true},{headers:{"Cache-Control":"private, no-store"}});
    }
    if (cookie(req, order) !== sign(order))
      return Response.json(
        previewRecoveryGrant() ? { approved: false, recoveryAvailable: true } : { approved: false },
        { status: 403, headers: { "Cache-Control": "private, no-store" } },
      );
    const result = await reconcilePayment(payment);
    if (!result || result.orderId !== order || !result.approved)
      return Response.json({ approved: false });
    const id = result.plan;
    return Response.json(
      { approved: true, plan: id },
      {
        headers: {
          "Cache-Control": "private, no-store",
          "Set-Cookie": header(
            "pd_" + id,
            payment + "." + sign(id + "." + payment),
          ),
        },
      },
    );
  } catch {
    return Response.json({ approved: false }, { status: 503 });
  }
}
