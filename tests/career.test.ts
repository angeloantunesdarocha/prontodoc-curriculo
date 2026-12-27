import test from "node:test";
import assert from "node:assert/strict";
import { compare, criteria, models, sections, parseCV } from "../lib/career";
import { isPlanId } from "../lib/plans";
import { POST } from "../app/api/checkout/route";
import { GET } from "../app/api/orders/status/route";
import { verified } from "../lib/access";
import { combineSpeechResults } from "../lib/speech";
import { assessInterviewAnswer } from "../lib/interview";
test("pedido de esclarecimento não vira a melhor nota", () => {
  const confused = assessInterviewAnswer("Que ação foi sua e que resultado você observou?", "Como assim? Não entendi essa pergunta.");
  assert.equal(confused.needsClarification, true);
  assert.equal(confused.score, 0);
  const answered = assessInterviewAnswer("Fale sobre você", "Trabalho como vigilante patrimonial e estudo Sistemas de Informação. Organizei documentos de uma equipe e o processo melhorou.");
  assert.equal(answered.needsClarification, false);
  assert.ok(answered.score > confused.score);
  assert.ok(answered.tips.some(tip => tip.startsWith("Ponto positivo")));
});
test("transcrição cumulativa não repete o começo da resposta", () => {
  const first = [{ 0: { transcript: "Organizei documentos" } }];
  const next = [
    first[0],
    { 0: { transcript: "e acompanhei pedidos de clientes" } },
  ];
  assert.equal(combineSpeechResults("", first), "Organizei documentos");
  assert.equal(
    combineSpeechResults("", next),
    "Organizei documentos e acompanhei pedidos de clientes",
  );
  assert.equal(
    combineSpeechResults("Resposta inicial", next),
    "Resposta inicial Organizei documentos e acompanhei pedidos de clientes",
  );
});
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
      live_mode: true,
      currency_id: "BRL",
      transaction_amount: 4.9,
      external_reference: "",
    };
    globalThis.fetch = async (url) =>
      Response.json(
        String(url).endsWith("/users/me")
          ? { id: 77, tags: ["normal"], site_id: "MLB" }
          : String(url).includes("preferences")
            ? {
                collector_id: 77,
                init_point: "https://www.mercadopago.com.br/checkout",
              }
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
      { live_mode: false },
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

import { validWorkspace } from "../lib/workspace";
import { GET as options } from "../app/api/account-options/route";
import { POST as coach } from "../app/api/coach/route";
test("restauração rejeita cópias incompletas", () => {
  const good = {
    jobs: [],
    docs: [{ cv, date: "hoje", letter: "" }],
    history: [],
  };
  assert.equal(validWorkspace(good), true);
  assert.equal(validWorkspace({ ...good, docs: [{ cv: {} }] }), false);
  assert.equal(
    validWorkspace({
      ...good,
      history: [{ date: "hoje", role: "RH", score: 101 }],
    }),
    false,
  );
  assert.equal(validWorkspace({ ...good, jobs: [null] }), false);
});
test("provedores de login e revisão com IA simulados", async () => {
  const original = globalThis.fetch;
  const env = process.env;
  process.env = {
    ...env,
    VERCEL_ENV: "test",
    OPENAI_API_KEY: "mock",
    MERCADO_PAGO_ACCESS_TOKEN: "mock",
    NEXT_PUBLIC_SUPABASE_URL: "https://example.org",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "mock",
  };
  try {
    globalThis.fetch = async () =>
      Response.json({ external: { email: true, google: false } });
    assert.deepEqual(await (await options()).json(), {
      email: true,
      google: false,
    });
    const { sign } = await import("../lib/access");
    const req = (cookie: string) =>
      new Request("https://example.org/api/coach", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify({ answer: "Organizei os pedidos da loja." }),
      });
    assert.equal((await coach(req(""))).status, 403);
    const proof = "pd_interview=123." + sign("interview.123");
    const output = {
      feedback: "Inclua o resultado",
      exemplo: "Organizei os pedidos",
      pergunta: "Qual foi o resultado?",
    };
    globalThis.fetch = async (url) =>
      String(url).includes("mercadopago")
        ? Response.json({
            id: 123,
            status: "approved",
            live_mode: true,
            currency_id: "BRL",
            transaction_amount: 9.9,
            external_reference:
              "prontodoc_interview_00000000-0000-0000-0000-000000000000",
          })
        : Response.json({
            choices: [{ message: { content: JSON.stringify(output) } }],
          });
    assert.deepEqual(await (await coach(req(proof))).json(), output);
    process.env.VERCEL_ENV = "preview";
    assert.equal((await coach(req(proof))).status, 503);
  } finally {
    globalThis.fetch = original;
    process.env = env;
  }
});
test("preview usa somente token, checkout e pagamentos de teste", async () => {
  const original = globalThis.fetch;
  const env = process.env;
  const host = "prontodoc-curriculo-exemplo.vercel.app";
  process.env = {
    ...env,
    VERCEL_ENV: "preview",
    VERCEL_URL: host,
    MERCADO_PAGO_ACCESS_TOKEN: "live",
    MERCADO_PAGO_TEST_ACCESS_TOKEN: "",
  };
  const request = () =>
    new Request("https://" + host + "/api/checkout", {
      method: "POST",
      body: JSON.stringify({ plan: "interview" }),
    });
  try {
    let calls = 0;
    let sandbox = "https://sandbox.mercadopago.com.br/checkout";
    let tags: string[] = ["normal"],
      collector = 77;
    globalThis.fetch = async (url, o) => {
      if (String(url).endsWith("/users/me"))
        return Response.json({ tags, id: 77, site_id: "MLB" });
      calls++;
      assert.equal(
        new Headers(o?.headers).get("authorization"),
        "Bearer APP_USR-fake",
      );
      const body = JSON.parse(String(o?.body));
      assert.equal(body.notification_url, undefined);
      assert.equal(new URL(body.back_urls.success).hostname, host);
      return Response.json({
        collector_id: collector,
        init_point: sandbox,
        sandbox_init_point: "https://sandbox.mercadopago.com.br/ignored",
      });
    };
    assert.equal((await POST(request())).status, 403);
    process.env.MERCADO_PAGO_TEST_ACCESS_TOKEN = "live";
    assert.equal((await POST(request())).status, 403);
    assert.equal(calls, 0);
    process.env.MERCADO_PAGO_TEST_ACCESS_TOKEN = "APP_USR-fake";
    assert.equal((await POST(request())).status, 403);
    assert.equal(calls, 0);
    tags = ["test_user"];
    assert.equal((await POST(request())).status, 502);
    sandbox = "https://www.mercadopago.com.br/checkout";
    collector = 78;
    assert.equal((await POST(request())).status, 502);
    collector = 77;
    const response = await POST(request());
    const payload = await response.json();
    assert.equal(payload.checkoutUrl, sandbox);
    const cookie = response.headers.get("set-cookie")!.split(";")[0];
    const check = () =>
      GET(
        new Request(
          "https://" +
            host +
            "/api/orders/status?payment_id=42&order=" +
            payload.orderId,
          { headers: { cookie } },
        ),
      );
    const payment = {
      live_mode: true as boolean | null,
      status: "approved",
      id: 42,
      collector_id: 77,
      currency_id: "BRL",
      transaction_amount: 9.9,
      external_reference: payload.orderId,
    };
    globalThis.fetch = async (url) =>
      Response.json(String(url).endsWith("/users/me")
        ? { tags, id: 77, site_id: "MLB" }
        : payment);
    for (const live_mode of [true, false]) {
      payment.live_mode = live_mode;
      assert.equal((await (await check()).json()).approved, true);
    }
    payment.collector_id = 78;
    assert.equal((await (await check()).json()).approved, false);
    payment.collector_id = 77;
    tags = ["normal"];
    assert.equal((await (await check()).json()).approved, false);
    tags = ["test_user"];
    payment.live_mode = null;
    assert.equal((await (await check()).json()).approved, false);
  } finally {
    globalThis.fetch = original;
    process.env = env;
  }
});

import {
  POST as trial,
  GET as availability,
} from "../app/api/coach/trial/route";
test("IA de prévia exige consentimento e preço zero, sem fallback pago", async () => {
  const env = process.env,
    original = globalThis.fetch;
  process.env = { ...env, VERCEL_ENV: "preview", VERCEL_OIDC_TOKEN: "mock" };
  const req = (consent = true) =>
    new Request("https://example.org/api/coach/trial", {
      method: "POST",
      headers: {
        origin: "https://example.org",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        question: "Como atendeu?",
        answer: "Eu ouvi e orientei o cliente.",
        consent,
        profile: "NÃO ENVIAR",
      }),
    });
  let price: string | undefined = "0",
    calls = 0;
  const id = "nvidia/nemotron-3.5-lightning-free";
  try {
    globalThis.fetch = async (url, options) => {
      if (String(url).endsWith("/models"))
        return Response.json({
          data: [{ id, pricing: { input: price, output: "0" } }],
        });
      calls++;
      assert.equal(url, "https://ai-gateway.vercel.sh/v1/chat/completions");
      const body = JSON.parse(String(options?.body));
      assert.equal(body.model, id);
      assert.ok(!String(options?.body).includes("NÃO ENVIAR"));
      return Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                feedback: "Objetivo",
                exemplo: "Orientei o cliente.",
                pergunta: "E depois?",
              }),
            },
          },
        ],
      });
    };
    assert.equal((await trial(req(false))).status, 400);
    for (price of [undefined, "0.01", ""]) {
      assert.equal((await trial(req())).status, 503);
    }
    assert.equal(calls, 0);
    price = "0";
    delete process.env.VERCEL_OIDC_TOKEN;
    assert.equal(
      (await (await availability()).json()).reason,
      "authentication",
    );
    assert.equal(
      (
        await (
          await availability(
            new Request("https://example.org", {
              headers: { "x-vercel-oidc-token": "fake" },
            }),
          )
        ).json()
      ).available,
      true,
    );
    process.env.VERCEL_OIDC_TOKEN = "mock";
    assert.equal((await (await availability()).json()).available, true);
    assert.equal((await (await trial(req())).json()).feedback, "Objetivo");
    process.env.VERCEL_ENV = "production";
    assert.equal((await trial(req())).status, 404);
    assert.equal(calls, 1);
  } finally {
    process.env = env;
    globalThis.fetch = original;
  }
});

test("distingue limite do provedor, saída truncada, JSON inválido e resposta completa", async () => {
  const original = globalThis.fetch,
    env = process.env;
  process.env = { ...env, VERCEL_ENV: "preview", VERCEL_OIDC_TOKEN: "mock" };
  try {
    const req = () =>
      new Request("https://example.org/api/coach/trial", {
        method: "POST",
        headers: {
          origin: "https://example.org",
          "content-type": "application/json",
          "x-vercel-forwarded-for": "sample",
        },
        body: JSON.stringify({
          consent: true,
          question: "Como atendeu?",
          answer: "Ouvi e resolvi a dúvida.",
        }),
      });
    let status = 429,
      finish = "stop",
      content = "";
    globalThis.fetch = async (url) =>
      String(url).endsWith("/models")
        ? Response.json({
            data: [
              {
                id: "nvidia/nemotron-3.5-lightning-free",
                pricing: { input: "0", output: "0" },
              },
            ],
          })
        : Response.json(
            { choices: [{ finish_reason: finish, message: { content } }] },
            { status },
          );
    const result = async () => await (await trial(req())).json();
    assert.equal((await result()).reason, "gateway_429");
    status = 200;
    finish = "length";
    assert.equal((await result()).reason, "length");
    finish = "stop";
    content = "inválido";
    assert.equal((await result()).reason, "format");
    content =
      "```json\n" +
      JSON.stringify({
        feedback: "Claro",
        exemplo: "Ouvi",
        pergunta: "Quando?",
      }) +
      "\n```";
    assert.equal((await result()).feedback, "Claro");
  } finally {
    globalThis.fetch = original;
    process.env = env;
  }
});

test("Gemini usa apenas a chave de prévia, sem alternar de provedor", async () => {
  const env = process.env,
    original = globalThis.fetch;
  try {
    process.env = {
      ...env,
      VERCEL_ENV: "preview",
      PRONTODOC_GEMINI_FREE_KEY: "fake",
    };
    let calls = 0;
    globalThis.fetch = async (url, init) => {
      calls++;
      assert.equal(
        String(url),
        "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      );
      assert.equal(
        new Headers(init?.headers).get("authorization"),
        "Bearer fake",
      );
      assert.equal(
        JSON.parse(String(init?.body)).model,
        "gemini-3.1-flash-lite",
      );
      return Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                feedback: "Claro",
                exemplo: "Ouvi",
                pergunta: "Quando?",
              }),
            },
          },
        ],
      });
    };
    const req = () =>
      new Request("https://example.org/api/coach/trial", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://example.org",
          "x-vercel-forwarded-for": "demo2",
        },
        body: JSON.stringify({
          question: "Como?",
          answer: "Ouvi o cliente",
          consent: true,
        }),
      });
    assert.equal((await (await availability()).json()).google, true);
    assert.equal((await (await trial(req())).json()).feedback, "Claro");
    globalThis.fetch = async () => Response.json({}, { status: 429 });
    assert.equal((await (await trial(req())).json()).reason, "gateway_429");
    process.env.VERCEL_ENV = "production";
    assert.equal((await trial(req())).status, 404);
    assert.equal(calls, 1);
  } finally {
    process.env = env;
    globalThis.fetch = original;
  }
});

import { reserve } from "../lib/quota";
test("cota usa identificador pseudonimizado e recusa indisponibilidade", async () => {
  const env = process.env,
    original = globalThis.fetch;
  try {
    process.env = {
      ...env,
      NEXT_PUBLIC_SUPABASE_URL: "https://filmapcjdzisrprtleap.supabase.co",
      SUPABASE_SECRET_KEY: "",
    };
    assert.equal(await reserve("teste", true), false);
    process.env.SUPABASE_SECRET_KEY = "mock";
    globalThis.fetch = async (url, opts) => {
      assert.ok(String(url).endsWith("/rpc/reserve_pd_review"));
      assert.match(
        JSON.parse(String(opts?.body)).subject_hash,
        /^[0-9a-f]{64}$/,
      );
      assert.ok(!String(opts?.body).includes("teste"));
      return Response.json(false);
    };
    assert.equal(await reserve("teste", true), false);
    globalThis.fetch = async () => Response.json(true);
    assert.equal(await reserve("teste", false), true);
  } finally {
    process.env = env;
    globalThis.fetch = original;
  }
});

import { sameWorkspace } from "../lib/workspace";
test("confirma JSONB reordenado e detecta conteúdo alterado, ausente ou incompleto", () => {
  const docs = [{ date: "15/12/2026", cv, letter: "" }];
  const data = { docs, jobs: [], history: [] };
  assert.equal(
    sameWorkspace(data, {
      history: [],
      jobs: [],
      docs: [{ cv, letter: "", date: "15/12/2026" }],
    }),
    true,
  );
  assert.equal(
    sameWorkspace(data, {
      ...data,
      docs: [{ ...docs[0], cv: { ...cv, name: "Outro" } }],
    }),
    false,
  );
  assert.equal(sameWorkspace(data, { ...data, docs: [] }), false);
  assert.equal(sameWorkspace(data, null), false);
});

import { resumePDF } from "../app/files";
import { getDocumentProxy } from "unpdf";
test("PDF A4 mantém os três cursos em linhas distintas e pagina experiências longas", async () => {
  const courses = [
    "Excel Avançado – 60 horas.",
    "Atendimento ao Cliente – 40 horas.",
    "Gestão Financeira – 80 horas.",
  ];
  for (const long of [false, true]) {
    const file = await resumePDF(
      {
        ...cv,
        courses: courses.join("\r\n"),
        experience:
          "Assistente – Empresa Exemplo\nJaneiro de 2022 a dezembro de 2025\n" +
          "• Apoio à equipe.\n".repeat(long ? 90 : 5),
      },
      0,
      0,
      true,
      "",
      38,
      "center",
      { offsetX: 0, offsetY: 0, breakAfter: 0 },
    );
    const pdf = await getDocumentProxy(
      new Uint8Array(await file.arrayBuffer()),
    );
    try {
      assert.equal(pdf.numPages > 1, long);
      const found: string[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        assert.equal(Math.round(page.view[2]), 595);
        assert.equal(Math.round(page.view[3]), 842);
        const items = (await page.getTextContent()).items;
        for (const item of items)
          if ("str" in item && courses.includes(item.str.trim()))
            found.push(i + "-" + item.transform[5]);
      }
      assert.equal(new Set(found).size, 3);
    } finally {
      await pdf.cleanup();
    }
  }
});
import { cvFilename, licenseCategory, skillLabel } from "../lib/templates";
test("Oito layouts, texto extraível e rodapé por idioma", async () => {
  assert.equal(cvFilename("João Sá", 0), "Joao_Sa_Curriculo.pdf");
  for (let m = 0; m < 8; m++)
    for (let l = 0; l < 3; l++) {
      const file = await resumePDF(
        { ...cv, license: "CNH D", courses: "Python\nGitHub" },
        m,
        l,
        true,
        "",
        38,
        "center",
        { offsetX: 0, offsetY: 0, breakAfter: 0 },
      );
      const pdf = await getDocumentProxy(
        new Uint8Array(await file.arrayBuffer()),
      );
      try {
        const page = await pdf.getPage(1);
        const text = (await page.getTextContent()).items
          .map((i) => ("str" in i ? i.str : ""))
          .join(" ");
        assert.ok(
          text.includes(
            ["PRONTODOC GRÁTIS", "PRONTODOC FREE", "PRONTODOC GRATIS"][l],
          ),
        );
        assert.ok(text.includes("Python") && text.includes("GitHub"));
        assert.equal(
          text.includes(
            [
              "CNH · Categoria D",
              "Driving licence class D",
              "Permiso de conducir D",
            ][l],
          ),
          m === 4,
        );
      } finally {
        await pdf.cleanup();
      }
    }
});
test("CNH antiga e nomes técnicos nas etiquetas", () => {
  for (const c of ["D", "Categoria D", "CNH D", "CNH · Categoria D"])
    assert.equal(licenseCategory(c), "D");
  assert.equal(licenseCategory("ab"), "AB");
  for (const s of ["HTML", "GitHub", "JavaScript", "Power BI", "iOS"])
    assert.equal(skillLabel(s), s);
  assert.equal(skillLabel("comunicação"), "Comunicação");
});
test("Perfis permanecem na primeira página no ATS e no Acadêmico compactos", async () => {
  for (const model of [5, 6]) {
    const file = await resumePDF(
      {
        ...cv,
        objective: "Objetivo\n".repeat(3),
        skills: "Python, HTML, GitHub",
        education: "Formação\n".repeat(5),
        courses: "Curso\n".repeat(5),
        experience: model === 6 ? "Atividade\n".repeat(13) : "",
        certificates: "Python\nSQL",
        languages: "Português\nInglês",
        links: "github.com/exemplo\nlinkedin.com/in/exemplo",
        projects: "Projeto\n".repeat(5),
        research: "Pesquisa\nDescrição",
        publications: "Artigo",
        tutoring: "Monitoria",
        github: "github.com/exemplo",
        linkedin: "linkedin.com/in/exemplo",
        portfolio: "example.com",
        lattes: "lattes.cnpq.br/0000",
      },
      model,
      0,
      true,
      "",
      38,
      "center",
      { offsetX: 0, offsetY: 0, breakAfter: 0 },
    );
    const pdf = await getDocumentProxy(
      new Uint8Array(await file.arrayBuffer()),
    );
    try {
      assert.equal(pdf.numPages, 1);
      const text = (await (await pdf.getPage(1)).getTextContent()).items
        .map((i) => ("str" in i ? i.str : ""))
        .join(" ");
      assert.match(text, /github\.com\/exemplo.*linkedin\.com\/in\/exemplo/);
    } finally {
      await pdf.cleanup();
    }
  }
});

test("Vaga do Grupo Horizonte separa critérios, aponta provas e preserva o currículo", () => {
  const ad = `VAGA: ASSISTENTE ADMINISTRATIVO
Empresa: Grupo Horizonte
Local: Montes Claros – MG

Responsabilidades:
• Atendimento presencial e telefônico.
• Organização e arquivamento de documentos.
• Controle de estoque.
• Elaboração de planilhas e relatórios gerenciais.
• Apoio ao departamento financeiro.
• Acompanhamento de pedidos e fornecedores.

Requisitos:
• Ensino médio completo.
• Experiência mínima de dois anos na área administrativa.
• Excel intermediário ou avançado.
• Conhecimento em sistemas ERP.
• Conhecimento em Power BI.
• Boa comunicação e organização.
• Capacidade de trabalhar em equipe.

Diferenciais:
• Experiência com emissão de notas fiscais.
• Conhecimento em SAP.
• Inglês intermediário.
`;
  const carlos = {
    name: "Carlos Eduardo da Silva Santos",
    email: "carlos.teste@example.com",
    phone: "(38) 99999-0000",
    city: "Janaúba – MG",
    role: "Assistente Administrativo",
    objective:
      "Atuar na área administrativa, contribuindo para a organização dos processos internos, atendimento ao cliente e melhoria dos resultados da empresa.",
    education: "Tecnólogo em Gestão Empresarial – Faculdade Exemplo – 2021.",
    courses:
      "Excel Avançado – 60 horas.\nAtendimento ao Cliente – 40 horas.\nGestão Financeira – 80 horas.",
    experience:
      "Assistente Administrativo – Empresa Exemplo Ltda.\nJaneiro de 2022 a dezembro de 2025\n\n• Atendimento presencial e telefônico.\n• Organização de documentos e arquivos.\n• Elaboração de planilhas e relatórios financeiros.\n• Controle de estoque e acompanhamento de pedidos.\n• Apoio ao departamento financeiro.",
    skills:
      "Organização, comunicação, liderança, trabalho em equipe, resolução de problemas e domínio do pacote Office.",
  };
  // Cenário observado na prévia com arquivamento explícito.
  const explicit = compare(ad, {
    ...carlos,
    experience: carlos.experience.replace(
      "Organização de documentos e arquivos.",
      "Organização e arquivamento de documentos físicos e digitais.",
    ),
  });
  assert.deepEqual(
    [
      explicit.score,
      explicit.matched.length,
      explicit.items.length,
      explicit.points,
      explicit.total,
    ],
    [66, 13, 21, 31, 47],
  );
  assert.deepEqual(
    [0, 1, 2].map(
      (g) => explicit.items.filter((i) => i.group === g && i.proof).length,
    ),
    [5, 8, 0],
  );
  assert.deepEqual(explicit.partial, ["Relatórios gerenciais"]);
  assert.deepEqual(
    [explicit.missing.length, explicit.potentialPoints, explicit.potential],
    [7, 33, 70],
  );
  // Controle com organização de documentos sem arquivamento explícito.
  const analysis = compare(ad, carlos);
  assert.deepEqual(
    [analysis.score, analysis.points, analysis.total],
    [62, 29, 47],
  );
  assert.deepEqual(
    [0, 1, 2].map(
      (group) => analysis.items.filter((i) => i.group === group).length,
    ),
    [8, 10, 3],
  );
  assert.deepEqual(analysis.manual, []);
  assert.doesNotMatch(
    analysis.items.map((i) => i.label).join(" "),
    /Horizonte|Montes|Claros|Grupo|Local/,
  );
  assert.match(
    analysis.items.find((i) => i.label.startsWith("Experiência mínima"))!.proof,
    /2022.*2025/,
  );
  for (const term of [
    "SAP",
    "Power BI",
    "Sistemas ERP",
    "Inglês intermediário",
  ])
    assert.ok(analysis.missing.includes(term));
  for (const k of ["courses", "skills"] as const) {
    const parts = (s: string) =>
      s
        .split(/[,;\n]/)
        .map((x) => x.trim())
        .sort();
    assert.deepEqual(
      parts(analysis.prioritize(carlos[k], k)),
      parts(carlos[k]),
    );
  }
});
test("Vaga ignora negações, respeita níveis, seções e repetições", () => {
  const candidate = {
    ...cv,
    objective: "SAP",
    skills: "Excel básico, Inglês básico",
    experience: "Sem experiência em Power BI",
  };
  const result = compare(
    "Requisitos: Excel avançado\nPower BI\nDiferencial: SAP\nInglês intermediário\nSAP\nBenefícios: Python",
    candidate,
  );
  assert.equal(result.total, 8);
  assert.equal(result.score, 0);
  assert.equal(compare("Requisitos: Excel\nDiferenciais: SAP", cv).score, 75);
  assert.equal(compare("Experiência não exigida em SAP", cv).matched.length, 0);
  assert.equal(
    compare("SAP", cv).prioritize("Sem experiência em Excel, SAP", "skills"),
    "Sem experiência em Excel, SAP",
  );
  assert.equal(
    compare("Requisitos: Comunicação", cv).prioritize(
      "Excel, comunicação",
      "skills",
    ),
    "comunicação, Excel",
  );
});

test("Vaga separa potencial e pontuação, sem adicionar competências", () => {
  const ad =
    "Requisitos: Excel avançado\nResponsabilidades: Relatórios gerenciais\nDiferenciais: SAP";
  const data = {
    ...cv,
    skills: "Comunicação, Excel básico",
    experience: "Relatórios financeiros",
  };
  const a = compare(ad, data);
  assert.deepEqual(
    [a.score, a.potential, a.points, a.potentialPoints],
    [0, 83, 0, 5],
  );
  assert.deepEqual(a.missing, ["SAP"]);
  assert.equal(a.prioritize(data.skills, "skills"), data.skills);
  const b = compare(ad, {
    ...data,
    experience: "Relatórios financeiros e relatórios gerenciais",
  });
  assert.equal(b.score, 33);
  assert.equal(b.partial.length, 1);
  assert.equal(b.potential, 83);
  assert.equal(
    compare(ad, {
      ...cv,
      skills: "Sem Excel",
      experience: "Não produzi relatórios financeiros",
    }).potential,
    0,
  );
  assert.equal(compare("", cv).potential, 0);
  assert.equal(
    compare("Excel avançado", { ...cv, skills: "Excel avançado" }).partial
      .length,
    0,
  );
});
test("importação de PDF preserva habilidades quando rodapé vem colado", () => {
  const source =
    "Carlos Eduardo da Silva Santos\nAssistente Administrativo\n" +
    "carlos.teste@example.com | (38) 99999-0000 | Janaúba – MG\n" +
    "Habilidades\nOrganização, comunicação, liderança, trabalho em equipe, resolução de problemas edomínio do pacote Office.PRONTODOC GRÁTIS 1 / 1";
  const result = parseCV(source);
  assert.equal(
    result.skills,
    "Organização, comunicação, liderança, trabalho em equipe, resolução de problemas e domínio do pacote Office.",
  );
  assert.equal(result.city, "Janaúba – MG");
  for (const joined of ["edomínio", "e\u200bdomínio", "edominio"]) {
    const variant = parseCV(source.replace("edomínio", joined));
    assert.equal(variant.skills, result.skills);
  }
  const wrapped = source.replace(
    "edomínio do pacote Office.PRONTODOC",
    "e\n domínio do pacote Office.\nPRONTODOC",
  );
  assert.equal(parseCV(wrapped).skills, result.skills);
});

test("dúvidas não avançam, repetição não pontua e relato de atendimento é válido",()=>{
 const q="Que ação foi sua e que resultado você observou?";
 for(const a of ["Não entendi","Não entendi o que eu fiz nessa pergunta","Pode repetir?","eu ".repeat(30)]){
 const r=assessInterviewAnswer(q,a);
 assert.ok(r.retry);assert.equal(r.score,0);
 }
 const r=assessInterviewAnswer(q,"Não entendi o pedido do cliente no começo, então pedi detalhes e resolvi o problema.");
 assert.equal(r.retry,"");assert.ok(r.score>0);
 assert.equal(r.score,r.criteria.reduce((sum,c)=>sum+c.points,0));
 assert.match(assessInterviewAnswer("Fale sobre você","Não entendi").retry,/estuda/);
 assert.match(assessInterviewAnswer("Por que você se interessou por esta vaga?","Não entendi").retry,/atividade/);
});
test("resultado genérico pede evidência e preserva o relato",()=>{
 const a="Não entendi o cliente, pedi detalhes e resolvi o problema.";
 const r=assessInterviewAnswer("Conte uma situação",a);
 assert.equal(r.revised,a);
 assert.equal(r.score,85);
 assert.match(r.focus,/mudou/);
 assert.equal(assessInterviewAnswer("Conte uma situação","Não entendeu o cliente, pediu detalhes e resolveu.").retry,"");
});

import { summary as interviewSummary } from "../lib/interview";
test("palavras soltas e exemplos sem método não recebem a nota máxima",()=>{
 const q="Fale sobre você";
 assert.ok(assessInterviewAnswer(q,"estudo busco organizei").score<50);
 const a="Estudo administração e busco uma vaga no comércio. Organizei pedidos durante um curso.";
 const r=assessInterviewAnswer(q,a);
 assert.equal(r.score,85);
 assert.notEqual(r.suggestion,a);
 assert.ok(!r.suggestion.includes("planilha"));
 assert.match(r.completion,/tarefa/);
});
test("a nota máxima exige contexto, método e efeito demonstrado no relato",()=>{
 const q="Conte uma situação de trabalho";
 const a="No curso, organizei os pedidos por data em uma planilha. Depois a equipe encontrou os pedidos que estavam atrasados.";
 assert.equal(assessInterviewAnswer(q,a).score,100);
 assert.ok(assessInterviewAnswer(q,"No curso, organizei os pedidos por data em uma planilha.").score<100);
});
test("planos por nível e lacuna, sem alterar o original",()=>{
 const question="Por que você se interessou por esta vaga?";
 const plan=(answer:string)=>interviewSummary([{question,answer,...assessInterviewAnswer(question,answer)}],"");
 const base=plan("Sempre tive vontade de trabalhar nesta área.");
 const high=plan("Gosto de atender pessoas nesta vaga porque durante um projeto organizei pedidos por data em uma planilha com dois colegas.");
 assert.notEqual(base.level,high.level);
 assert.equal(base.plan.length,7);
 assert.equal(high.plan.filter((d,i)=>d===base.plan[i]).length,0);
});

test('resultado observado reconhece compreensão e atendimento mais rápido', () => {
 const r=assessInterviewAnswer('Conte uma situação de trabalho e o resultado.', 'Organizei a fila e expliquei as atividades. As pessoas entenderam para onde ir e o atendimento ficou mais rápido.');
 assert.equal(r.criteria[2].points,30);
 assert.match(r.criteria[2].reason,/desfecho/);
 assert.doesNotMatch(r.focus,/mudou|observou/);
});


import { createHash } from "node:crypto";
import { POST as recoverPreviewOrder } from "../app/api/orders/recover/route";
test("recuperação exige autorização vigente do pedido de teste e restaura apenas a sessão normal", async () => {
  const order = "prontodoc_pdf_00000000-0000-0000-0000-000000000000";
  const code = "a".repeat(64), payment_id = "123";
  const origin = "https://prontodoc-curriculo-git-teste.vercel.app";
  const digest = createHash("sha256").update(code + ":" + order + ":" + payment_id).digest("hex");
  const req = (body: object = {order,payment_id,code}, from = origin) => new Request(origin + "/api/orders/recover", { method:"POST",headers:{"Content-Type":"application/json",Origin:from},body:JSON.stringify(body) });
  const check = (cookie = "") => new Request(origin+"/api/orders/status?order="+order+"&payment_id="+payment_id,{headers:{cookie}});
  
  const old = process.env, original = globalThis.fetch;
  process.env = {...old, VERCEL_ENV:"preview", VERCEL_GIT_COMMIT_REF:"test/entrevista-avaliacao-preview", MERCADO_PAGO_TEST_ACCESS_TOKEN:"APP_USR-fake", PRONTODOC_PREVIEW_RESTORE_GRANT:JSON.stringify({digest,expiresAt:Date.now()+600000})};
  let status = "approved", collector_id=77, tags=["test_user"];
  globalThis.fetch = async u => Response.json(String(u).endsWith("/users/me") ? {id:77,tags,site_id:"MLB"} : {id:123,collector_id,live_mode:true,currency_id:"BRL",status,transaction_amount:4.90,external_reference:order});
  try {
    const missingSession = await GET(check());
    assert.equal(missingSession.status,403);
    assert.deepEqual(await missingSession.json(),{approved:false,recoveryAvailable:true});
    assert.equal((await recoverPreviewOrder(req({order,payment_id,code:"b".repeat(64)}))).status,403);
    assert.equal((await recoverPreviewOrder(req({order,payment_id:"124",code}))).status,403);
    assert.equal((await recoverPreviewOrder(req({order,payment_id,code},"https://unexpected.example"))).status,403);
    status="refunded"; assert.equal((await recoverPreviewOrder(req())).status,403); status="approved";
    collector_id=78; assert.equal((await recoverPreviewOrder(req())).status,403); collector_id=77;
    tags=["normal"]; assert.equal((await recoverPreviewOrder(req())).status,403); tags=["test_user"];
    process.env.VERCEL_ENV="production"; assert.equal((await recoverPreviewOrder(req())).status,404); process.env.VERCEL_ENV="preview";
    process.env.VERCEL_GIT_COMMIT_REF="main"; assert.equal((await recoverPreviewOrder(req())).status,404); process.env.VERCEL_GIT_COMMIT_REF="test/entrevista-avaliacao-preview";
    process.env.PRONTODOC_PREVIEW_RESTORE_GRANT=JSON.stringify({digest,expiresAt:Date.now()-1000}); assert.equal((await recoverPreviewOrder(req())).status,404);
    process.env.PRONTODOC_PREVIEW_RESTORE_GRANT=JSON.stringify({digest,expiresAt:Date.now()+600000});
    const restored=await recoverPreviewOrder(req());
    assert.equal(restored.status,200);
    const orderCookie=restored.headers.get("set-cookie")!.split(";")[0];
    assert.ok(orderCookie.startsWith(order+"="));
    assert.ok(!orderCookie.includes("pd_pdf"));
    const confirmation=await GET(check(orderCookie));
    assert.deepEqual(await confirmation.json(),{approved:true,plan:"pdf"});
    const proof=confirmation.headers.get("set-cookie")!.split(";")[0];
    assert.deepEqual(await verified(check(proof)),["pdf"]);
    assert.deepEqual(await verified(check(proof+"x")),[]);
  } finally { process.env=old; globalThis.fetch=original; }
});

test("login da prévia começa e termina no endereço estável", async () => {
  const { needsStableLogin, stablePreview } = await import("../lib/login-origin");
  const original = globalThis.fetch;
  const env = process.env;
  process.env = {
    ...env, VERCEL_ENV: "preview",
    VERCEL_GIT_COMMIT_REF: "test/entrevista-avaliacao-preview",
    NEXT_PUBLIC_SUPABASE_URL: "https://example.org",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "mock",
  };
  try {
    globalThis.fetch = async () => Response.json({external:{google:true,email:true}});
    const settings = await (await options()).json();
    assert.equal(settings.previewOnly, true);
    assert.equal(needsStableLogin(stablePreview, settings.previewOnly), false);
    for (const origin of ["https://prontodoc-curriculo-abc.vercel.app", stablePreview+".example.org",
      stablePreview.replace("https:", "http:"), stablePreview+":8443"]) {
      assert.equal(needsStableLogin(origin, settings.previewOnly), true);
    }
    process.env.VERCEL_ENV = "production";
    assert.deepEqual(await (await options()).json(), {google:true,email:true});
    assert.equal(needsStableLogin("https://prontodoc-curriculo.vercel.app", false), false);
  } finally {
    globalThis.fetch = original;
    process.env = env;
  }
});
