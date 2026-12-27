# ProntoDoc Currículo — validação de lançamento

## Resultado na prévia

- [x] Comprador e vendedor fictícios distintos conferidos no painel oficial. A busca por referência não encontrou pagamento no pedido inicial. A única simulação autorizada no novo pedido resultou em uma aprovação de R$ 4,90 vinculada ao titular. Não repetir a compra.
- [x] A sessão sem login ficou bloqueada mesmo com histórico local. Outra sessão autenticada na mesma conta recuperou o PDF Profissional. Os dois PDFs de uma página foram renderizados e comparados, sem marca e sem diferença visual. O isolamento temporário de autenticação por aba foi removido.
- [x] Testes automatizados com identidade distinta, valor incorreto, vendedor diferente, estorno e contestação. RLS ativo nas duas tabelas de pedidos, sem acesso direto de clientes.
- [x] O alias estável já concluiu OAuth. A URL temporária voltava para produção. A prévia desta branch oferece um link fixo para iniciar e terminar a autenticação no alias estável, sem ampliar a lista de URLs do Supabase. Nunca transportar parâmetros de retorno, códigos ou conteúdo do editor entre origens.
- [x] Sitemap local com 59 endereços únicos e canônicos. Página de sucesso com noindex e no-referrer.

## Recuperação em celular físico aprovada em 27/12/2026

- [x] Às 08h59, em guia anônima com a mesma conta Google, Minhas compras mostrou PDF Profissional · Liberado e o plano ativo.
- [x] Às 09h05, a inspeção visual e a extração do PDF baixado confirmaram uma página A4 com o nome preenchido e sem marca d’água. Preservar a compra existente e manter os arquivos pessoais fora do repositório.

## Verificações isoladas

- [x] Rota POST e migração SQL da prévia em PostgreSQL local (PGlite), com respostas simuladas do Mercado Pago e adaptador local para as consultas do Supabase. Sem retorno do checkout, o evento assinado liberou o plano apenas para o titular entre duas identidades fictícias. A reentrega manteve um registro. Um estorno seguido de aprovação antiga manteve o acesso revogado. Assinatura inválida e vencida retornaram 401 e indisponibilidade do provedor retornou 503.
- [x] Em 42ad5e0, o HTML gerado omite o título do histórico vazio e coloca o suporte em bloco separado. Lint, 31 testes automatizados, um teste de HTML, build vinext e build Next.js passaram. Os 59 endereços únicos do sitemap têm canonical correspondente no HTML. robots.txt aponta para o sitemap.

## Antes de promover

- [ ] Em uma janela privada, abrir [Conta e nuvem](https://prontodoc-curriculo-git-test-entrevista-a-ceeeea-angeloantunes1.vercel.app/?conta=1#documentos) com uma segunda conta Google de teste autorizada no ProntoDoc, sem compras. Conferir que Minhas compras não mostra plano liberado e que o PDF permanece gratuito com marca. Não iniciar checkout.
- [x] Em 27/12/2026, o teste gratuito completou três respostas digitadas, diagnóstico e plano de sete dias. O editor manteve nome e cargo fictícios no modelo ATS. Sem login e histórico local, Minhas compras exibiu a orientação de entrada e o suporte sem título vazio.
- [ ] **Bloqueio de entrega**. O painel de teste registrou payment.created com HTTP 401 em 27/12/2026 às 02:59:59 UTC. A prévia 19ed748 reproduziu 401 com JSON de autenticação da Vercel em POST público com Accept application/json. Sem esse Accept houve redirecionamento 302. A proteção do deployment está ativa. O 401 da rota por assinatura inválida tem corpo vazio. A janela de logs do evento original expirou, portanto a origem histórica exata e a assinatura original não foram comprovadas.
- [ ] Autorizar uma entrada HTTPS exclusiva para o webhook de teste. Manter a prévia protegida, aceitar somente POST na rota esperada, preservar data.id, x-signature e x-request-id e restringir o destino à prévia fixa. Não publicar segredos na URL. Uma exceção de domínio exporia todas as rotas. A preferência já criada contém notification_url própria. Conferir o destino efetivo antes de reenviar.
- [ ] Pelo painel de Teste, simular a notificação do mesmo recurso com assinatura nova para a entrada autorizada. Conferir 200, execução da rota, conciliação do vendedor e pedido, uma única aprovação e acesso do titular. O 200 isolado não comprova a conciliação. Não iniciar outro checkout.
- Referências oficiais — [proteção da Vercel](https://vercel.com/docs/deployment-protection), [escopo das exceções](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/deployment-protection-exceptions) e [notificações do Checkout Pro](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/payment-notifications).
- [ ] Conferir o espaçamento de Minhas compras no celular após a correção. Revalidar editor, importação, prévia multipágina, áudio, entrevista, transcrição e PDF em telas pequenas e grandes.
- [ ] Na versão candidata, conferir SHA do PR em rascunho e do alias, executar `npm run lint`, `npm test` e `npm run build:vercel`. Verificar que o link de uma URL temporária abre a prévia estável sem repassar parâmetros de origem.

## Produção e busca

- [ ] Com autorização, configurar no escopo de produção PD_ACCOUNT_ORDERS=enabled, SUPABASE_SECRET_KEY, MERCADO_PAGO_ACCESS_TOKEN e MERCADO_PAGO_WEBHOOK_SECRET. Conferir origem canônica, OAuth, vendedor correto e endpoint /api/mercadopago/webhook. Manter credenciais de teste e recuperação temporária fora desse escopo.
- [ ] Registrar o deployment anterior para reversão. Exigir autorização explícita para promoção após as verificações. Não promover artefato construído com variáveis públicas de prévia.
- [ ] Após publicação autorizada, validar resposta 200 e canonical das URLs públicas, /robots.txt e /sitemap.xml. Conferir noindex em /sucesso e ausência de URLs privadas no sitemap.
- [ ] Verificar a propriedade da URL canônica no Search Console, conferir envios existentes antes de enviar o sitemap e inspecionar a página inicial e um guia. Registrar o estado de indexação sem prometer prazo.
