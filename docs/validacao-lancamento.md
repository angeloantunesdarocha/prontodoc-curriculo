# ProntoDoc Currículo — validação de lançamento

## Resultado na prévia

- [x] Comprador e vendedor fictícios distintos conferidos no painel oficial. A busca por referência não encontrou pagamento no pedido inicial. A única simulação autorizada no novo pedido resultou em uma aprovação de R$ 4,90 vinculada ao titular. Não repetir a compra.
- [x] A sessão sem login ficou bloqueada mesmo com histórico local. Outra sessão autenticada na mesma conta recuperou o PDF Profissional. Os dois PDFs de uma página foram renderizados e comparados, sem marca e sem diferença visual. O isolamento temporário de autenticação por aba foi removido.
- [x] Testes automatizados com identidade distinta, valor incorreto, vendedor diferente, estorno e contestação. RLS ativo nas duas tabelas de pedidos, sem acesso direto de clientes.
- [x] O alias estável já concluiu OAuth. A URL temporária voltava para produção. A prévia desta branch oferece um link fixo para iniciar e terminar a autenticação no alias estável, sem ampliar a lista de URLs do Supabase. Nunca transportar parâmetros de retorno, códigos ou conteúdo do editor entre origens.
- [x] Sitemap local com 59 endereços únicos e canônicos. Página de sucesso com noindex e no-referrer.

## Teste em outro aparelho

1. Em um celular ou notebook com navegador privado, abra [Conta e nuvem](https://prontodoc-curriculo-git-test-entrevista-a-ceeeea-angeloantunes1.vercel.app/?conta=1#documentos). Se a Vercel solicitar acesso, use somente uma sessão autorizada.
2. Antes do login, confira que Minhas compras não libera um plano. Entre com Google na mesma conta do ProntoDoc usada na compra. Não use o comprador fictício do Mercado Pago como login Google.
3. Em Minhas compras, confirme apenas PDF Profissional · Liberado. Em Criar currículo, preencha um nome fictício e escolha Baixar PDF sem marca. Confira o arquivo. O rascunho local não acompanha automaticamente o direito ao plano.
4. Se aparecer cobrança, erro ou domínio de produção, pare e registre apenas a mensagem sem dados privados. Não abra outro checkout. Feche a janela privada ao terminar.

## Antes de promover

- [ ] Registrar a validação física acima e testar em outra sessão com uma segunda conta ProntoDoc de teste autorizada, sem criar conta pessoal. Esperado na segunda conta sem compras: PDF grátis, sem plano liberado.
- [ ] Confirmar entrega autenticada do webhook independentemente do retorno do checkout, reentrega idempotente e rejeição de evento antigo em ambiente controlado. A aprovação no banco por si só não comprova o canal de entrega.
- [ ] Revalidar editor, importação, prévia multipágina, áudio, entrevista, transcrição e PDF em telas pequenas e grandes.
- [ ] Na versão candidata, conferir SHA do PR em rascunho e do alias, executar `npm run lint`, `npm test` e `npm run build:vercel`. Verificar que o link de uma URL temporária abre a prévia estável sem repassar parâmetros de origem.

## Produção e busca

- [ ] Com autorização, configurar no escopo de produção PD_ACCOUNT_ORDERS=enabled, SUPABASE_SECRET_KEY, MERCADO_PAGO_ACCESS_TOKEN e MERCADO_PAGO_WEBHOOK_SECRET. Conferir origem canônica, OAuth, vendedor correto e endpoint /api/mercadopago/webhook. Manter credenciais de teste e recuperação temporária fora desse escopo.
- [ ] Registrar o deployment anterior para reversão. Exigir autorização explícita para promoção após as verificações. Não promover artefato construído com variáveis públicas de prévia.
- [ ] Após publicação autorizada, validar resposta 200 e canonical das URLs públicas, /robots.txt e /sitemap.xml. Conferir noindex em /sucesso e ausência de URLs privadas no sitemap.
- [ ] Verificar a propriedade da URL canônica no Search Console, conferir envios existentes antes de enviar o sitemap e inspecionar a página inicial e um guia. Registrar o estado de indexação sem prometer prazo.
