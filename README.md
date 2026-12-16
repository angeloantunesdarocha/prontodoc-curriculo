# ProntoDoc

Plataforma brasileira para criação de currículo profissional, preparação para
vagas e simulação de entrevistas. O projeto inclui:

- gerador de currículo com opção de foto;
- currículo em PDF e pacotes de candidatura;
- entrevista gratuita com três perguntas e treino personalizado;
- guias de carreira indexáveis pelo Google;
- checkout com confirmação no servidor do Mercado Pago;
- páginas de sucesso, sitemap e robots;
- experiência responsiva para celular Android.

## Publicação

O mesmo código está preparado para dois ambientes:

- **ChatGPT Sites:** `npm run build`
- **Vercel:** `npm run build:vercel`

## Arquitetura e verificação

Use Node 24, npm ci, npm run test:career e npm run build:vercel. No ambiente Sites, npm test também gera o Worker e verifica o HTML.

- app/Career.tsx apresenta a demonstração, os modelos e o checklist. lib/career.ts compara termos completos em campos profissionais. Não é uma estimativa de aprovação.
- app/files.ts carrega bibliotecas de PDF e DOCX sob demanda. A importação lê texto, sem OCR. Os títulos podem ser exibidos em português, espanhol ou inglês. O texto do candidato permanece no idioma original.
- app/Workspace.tsx mantém versões, cartas, candidaturas e notas locais. As fotos são temporárias. A cópia da nuvem é manual e não inclui credenciais, fotos nem recibos.
- app/Cloud.tsx depende de NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Antes de habilitar, aplicar supabase/migrations/202612150001_career_workspace.sql em homologação, testar isolamento com duas contas, ativar e-mail e Google no Supabase e cadastrar a origem com /?conta=1 nos retornos. Nunca usar chave secreta no cliente.
- app/entrevista/simulator.tsx funciona com texto e voz do navegador. A avaliação opcional usa OPENAI_API_KEY no servidor após consentimento e verificação do plano. O limite em memória é por instância. Para escala, usar limite distribuído e monitorar custos.
- Na Vercel configurar NEXT_PUBLIC_SITE_URL de produção e MERCADO_PAGO_ACCESS_TOKEN apenas no servidor. Na prévia, use somente MERCADO_PAGO_TEST_ACCESS_TOKEN (prefixo TEST-) limitado à branch. Abra a URL exata do deployment, sem alias. Somente sandbox_init_point do Mercado Pago Brasil é aceito e o pagamento deve ter live_mode falso. Sem token de teste, a compra fica desabilitada. A prévia usa apenas o teste opcional NVIDIA Nemotron via Vercel AI Gateway com OIDC. O GET de `/api/coach/trial` confere a presença da credencial e o catálogo, sem gerar texto. O POST exige consentimento e preços de entrada e saída iguais a zero. Até 9 tentativas por hora por origem de rede por instância. Em falha, mantém a avaliação local. Não habilitar o teste em produção. O checkout gera uma referência por pedido. O retorno exige o mesmo navegador. O servidor confirma ID, preço, moeda, status e referência. O cookie por plano é assinado, expira em um ano e depende do token atual. A autorização é reconsultada no provedor. O PDF é gerado no cliente e não tem proteção contra modificação do próprio navegador.
- Antes de publicar, validar a volta de um checkout em sandbox, cancelamento e estorno, testar voz em aparelho real e definir a recuperação de compras antigas. Links antigos sem referência não são aceitos como comprovante automático. A lista de compras locais é informativa. Não migrar permissões de localStorage sem conciliação.
- Teste manual com dados fictícios em tela estreita e desktop. Alterne os oito modelos, recarregue, importe PDF e DOCX, compare com um anúncio, confira acentos e a marca gratuita em todas as páginas, registre uma candidatura e conclua três perguntas com download do relatório.

Nunca salve tokens ou arquivos `.env` no GitHub.

A clean full-stack starter running on
[vinext](https://github.com/cloudflare/vinext), with optional Cloudflare D1 and
Drizzle support.

## Prerequisites

- Node.js `>=22.13.0`
- Linux with `flock`, `curl`, and GNU `timeout`

## Sites Lifecycle

The Sites lifecycle CLI runs the locked dependency install before returning this checkout. Edit the source under `app/`, then checkpoint when a coherent milestone is ready to inspect or share. The remote Sites builder runs `npm run build` against the pushed commit. Do not repeat install or build as a normal pre-checkpoint step.

This starter does not use `wrangler.jsonc`.

`install:ci` is intentionally a single, non-retrying `npm ci`. It refuses a concurrent install for the same project, consumes a matching image-seeded npm cache with `--prefer-offline` while retaining registry fallback for a missing cache object, otherwise downloads and verifies the complete vinext tarball recorded in `package-lock.json`, limits npm to one socket, and terminates a stalled install. `build` applies a short timeout and then validates the Sites artifact. These helpers target Linux and use GNU `timeout`; they are not native macOS scripts.

Scripts that need writable project-scoped home, npm, XDG, and temporary paths use `scripts/sites-env.sh`. The `dev` and `start` scripts honor the caller's runtime environment and keep Wrangler logs inside the checkout. The generated `.sites-runtime/` directory is disposable and ignored by Git.

## Included Shape

- edit site code under `app/`
- `app/chatgpt-auth.ts` provides optional dispatch-owned ChatGPT sign-in helpers
- `.openai/hosting.json` declares optional Sites D1 and R2 bindings
- `vite.config.ts` simulates declared bindings for local development
- `db/index.ts` reads the D1 binding from the Cloudflare Worker environment
- `db/schema.ts` starts intentionally empty
- `examples/d1/` contains an optional D1 example surface
- `drizzle.config.ts` supports local migration generation when needed

## Workspace Auth Headers

OpenAI workspace sites can read the current user's email from
`oai-authenticated-user-email`.

SIWC-authenticated workspace sites may also receive
`oai-authenticated-user-full-name` when the user's SIWC profile has a non-empty
`name` claim. The full-name value is percent-encoded UTF-8 and is accompanied by
`oai-authenticated-user-full-name-encoding: percent-encoded-utf-8`.

Treat the full name as optional and fall back to email when it is absent:

```tsx
import { headers } from "next/headers";

export default async function Home() {
  const requestHeaders = await headers();
  const email = requestHeaders.get("oai-authenticated-user-email");
  const encodedFullName = requestHeaders.get("oai-authenticated-user-full-name");
  const fullName =
    encodedFullName &&
    requestHeaders.get("oai-authenticated-user-full-name-encoding") ===
      "percent-encoded-utf-8"
      ? decodeURIComponent(encodedFullName)
      : null;

  const displayName = fullName ?? email;
  // ...
}
```

## Optional Dispatch-Owned ChatGPT Sign-In

Import the ready-to-use helpers from `app/chatgpt-auth.ts` when the site needs
optional or required ChatGPT sign-in:

- Use `getChatGPTUser()` for optional signed-in UI.
- Use `requireChatGPTUser(returnTo)` for server-rendered pages that should send
  anonymous visitors through Sign in with ChatGPT.
- Use `chatGPTSignInPath(returnTo)` and `chatGPTSignOutPath(returnTo)` for
  browser links or actions.
- Pass a same-origin relative `returnTo` path for the destination after sign-in
  or sign-out. The helper validates and safely encodes it.
- Mark protected pages with `export const dynamic = "force-dynamic"` because
  they depend on per-request identity headers.

Dispatch owns `/signin-with-chatgpt`, `/signout-with-chatgpt`, `/callback`, the
OAuth cookies, and identity header injection. Do not implement app routes for
those reserved paths. Routes that do not import and call the helper remain
anonymous-compatible.

SIWC establishes identity only; it does not prove workspace membership. Use the
Sites hosting platform's access policy controls for workspace-wide restrictions,
or enforce explicit server-side membership or allowlist checks.

Use SIWC for account pages, user-specific dashboards, saved records, and write
actions tied to the current ChatGPT user. Leave public content anonymous.

## Diagnostic Commands

- `npm run install:ci`: perform the one bounded lockfile install
- `npm run dev`: start the Vite/Vinext development server
- `npm run build`: build and validate the deployable Sites artifact
- `npm run start`: start the built Vinext application
- `npm test`: build, validate, and verify the rendered development-preview metadata
- `npm run validate:artifact`: recheck an existing artifact's manifest and ESM `default.fetch` export
- `npm run db:generate`: generate Drizzle migrations after schema changes

Use build and validation commands for targeted diagnosis after a remote failure, not as part of the normal checkpoint path.

The timeout defaults can be overridden for a controlled canary with `SITES_INSTALL_TIMEOUT`, `SITES_INSTALL_KILL_AFTER`, `SITES_BUILD_TIMEOUT`, and `SITES_BUILD_KILL_AFTER`. A timeout fails the command; the helpers never retry an unchanged install or build.

## Learn More

- [vinext Documentation](https://github.com/cloudflare/vinext)
- [Drizzle D1 Guide](https://orm.drizzle.team/docs/get-started/d1-new)
