import test from "node:test";
import assert from "node:assert/strict";
import { compare, criteria, models, sections, parseCV } from "../lib/career";
import { isPlanId } from "../lib/plans";
import { POST } from "../app/api/checkout/route";
import { GET } from "../app/api/orders/status/route";
import { verified } from "../lib/access";
const cv = {
  name: "Teste",
  email: "test@example.org",
  city: "",
  phone: "",
  role: "Vendas",
  experience: "",
  courses: "",
  education: "",
  objective: "",
  skills: "Excel, Comunicação",
};
test("termos inteiros, acentos, sem bônus arbitrário", () => {
  assert.equal(compare("Excel e comunicação", cv).score, 100);
  assert.equal(compare("Excelência e SQL", cv).score, 0);
  assert.equal(compare("Excel e SQL", cv).score, 50);
  assert.equal(compare("", cv).score, 0);
  assert.equal(criteria(cv).filter(([ok]) => ok).length, 2);
});
test("modelos preservam todas as seções", () => {
  assert.equal(models.length, 8);
  models.forEach((_, i) => assert.equal(new Set(sections(i)).size, 5));
  assert.equal(
    parseCV("Ana\nFormação\nCurso técnico").education,
    "Curso técnico",
  );
});
test("checkout e confirmação com provedor simulado", async () => {
  assert.equal(isPlanId("constructor"), false);
  const original = globalThis.fetch;
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN;
  process.env.MERCADO_PAGO_ACCESS_TOKEN = "mock";
  try {
    let payment = {
      id: 123,
      status: "approved",
      currency_id: "BRL",
      transaction_amount: 4.9,
      external_reference: "",
    };
    globalThis.fetch = async (url) =>
      Response.json(
        String(url).includes("preferences")
          ? { init_point: "https://example.org" }
          : payment,
      );
    const checkout = await POST(
      new Request("https://example.org", {
        method: "POST",
        body: JSON.stringify({ plan: "pdf" }),
      }),
    );
    const { orderId } = await checkout.json();
    payment.external_reference = orderId;
    const cookie = checkout.headers.get("set-cookie")!.split(";")[0];
    const req = (cookie: string) =>
      new Request(
        "https://example.org/api/orders/status?order=" +
          orderId +
          "&payment_id=123",
        { headers: { cookie } },
      );
    assert.equal((await GET(req(""))).status, 403);
    const result = await GET(req(cookie));
    assert.equal((await result.json()).approved, true);
    const proof = result.headers.get("set-cookie")!.split(";")[0];
    assert.deepEqual(await verified(req(proof)), ["pdf"]);
    assert.deepEqual(await verified(req(proof + "x")), []);
    for (const bad of [
      { currency_id: "USD" },
      { transaction_amount: 1 },
      { status: "refunded" },
      { id: 111 },
      { external_reference: "outro" },
    ]) {
      const old = payment;
      payment = { ...old, ...bad };
      assert.equal((await (await GET(req(cookie))).json()).approved, false);
      payment = old;
    }
  } finally {
    globalThis.fetch = original;
    if (token === undefined) delete process.env.MERCADO_PAGO_ACCESS_TOKEN;
    else process.env.MERCADO_PAGO_ACCESS_TOKEN = token;
  }
});
