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

- [x] Em 27/12, login Google confirmado na segunda conta autorizada na prévia estável, em aba com autenticação separada. A primeira sessão manteve o plano pago. A segunda exibiu “Nenhuma compra liberada” e “Baixar PDF grátis” mesmo com histórico local. Consulta SQL somente leitura pela mesma referência e pelo titular da segunda conta retornou zero pedidos. A aprovação original permaneceu única. O teste verificou a interface e o vínculo no banco, sem baixar arquivo pessoal, acessar currículo na nuvem ou abrir checkout. A alteração temporária de autenticação foi revertida em e095059.
- [x] Em 27/12/2026, o teste gratuito completou três respostas digitadas, diagnóstico e plano de sete dias. O editor manteve nome e cargo fictícios no modelo ATS. Sem login e histórico local, Minhas compras exibiu a orientação de entrada e o suporte sem título vazio.
- [ ] **Entrega direta à rota Next.js ainda pendente**. O painel de teste registrou payment.created com HTTP 401 em 27/12/2026 às 02:59:59 UTC. A prévia 19ed748 reproduziu 401 com JSON de autenticação da Vercel em POST público com Accept application/json. Sem esse Accept houve redirecionamento 302. A proteção do deployment está ativa. O 401 da rota por assinatura inválida tem corpo vazio. A janela de logs do evento original expirou, portanto a origem histórica exata e a assinatura original não foram comprovadas.
- [x] Entrada exclusiva de diagnóstico autorizada e criada em 27/12 no Supabase, função pd-sandbox-receipt v1. GET público retornou 405 e POST sem assinatura retornou 401. Somente HMAC válido e recente permite consultar o registro aprovado da prévia, restrito ao par pagamento/vendedor fictício conferido e ao PDF de R$ 4,90. A função só faz leitura e não libera planos. Nove verificações locais com segredo e banco simulados incluíram duas respostas 200 para a mesma referência, rejeição de outro pagamento e vendedor, assinatura errada e vencida. Naquele momento ainda não havia confirmação externa.
- [x] Em 27/12/2026 às 13h11 UTC, os logs da função de diagnóstico nas últimas 24 horas continham somente os dois testes negativos anteriores (um POST 401 e um GET 405). Nenhum 2xx. A consulta restrita ao recurso de teste confirmou um único registro aprovado de R$ 4,90 para o vendedor esperado, chave estrangeira validada e RLS nas duas tabelas.
- [x] Em 27/12/2026, o titular autenticou os painéis e a assinatura de teste foi vinculada sem renovação. O simulador oficial de Pagamentos informou 200 OK para o recurso existente. A função pd-sandbox-receipt registrou exatamente um POST 200 às 13:20:24 UTC. A versão ativa v2 contém o mesmo código revisado. A resposta exige HMAC válido e recente, pagamento de teste e vendedor esperados e vínculo aprovado na prévia.
- [x] Após a simulação, a referência continuou com uma única tentativa, uma aprovação de R$ 4,90 e um titular. RLS ativo nas duas tabelas, zero concessões diretas aos clientes e chave única por ambiente e pagamento. A função apenas consulta. Repetição validada localmente, sem segundo envio pelo provedor.
- [x] Em 27/12, build isolado do Next.js 16.2.6 com a rota, bibliotecas e migração de 96e256f. Teste HTTP em loopback com a aprovação da prévia reproduzida em PostgreSQL descartável, titular e referência fictícios, assinatura local e APIs simuladas. Dois POST assinados simultâneos devolveram 200 e mantiveram uma aprovação. GET 405, assinatura ausente, vencida ou inválida 401 e indisponibilidade do provedor 503. Valor e vendedor divergentes não gravaram nada. Apenas o titular recuperou o plano. Estorno seguido de aprovação antiga manteve o bloqueio.
- [ ] Validar separadamente o processamento pela rota Next.js em destino de teste acessível ao provedor. A simulação na entrada de diagnóstico confirma a entrega assinada para um vínculo preexistente. O checkout vinculado ainda define notification_url no domínio da prévia protegida e essa [URL tem prioridade](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/payment-notifications). Não repetir pagamento nem usar a entrada de diagnóstico para vendas.
- [ ] Ao encerrar o diagnóstico, retirar a URL temporária do modo de teste antes de remover a função e o segredo específicos.
- Referências oficiais — [proteção da Vercel](https://vercel.com/docs/deployment-protection), [escopo das exceções](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/deployment-protection-exceptions) e [notificações do Checkout Pro](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/payment-notifications).
- [ ] Conferir o espaçamento de Minhas compras no celular após a correção. Revalidar editor, importação, prévia multipágina, áudio, entrevista, transcrição e PDF em telas pequenas e grandes.
- [ ] Na versão candidata, conferir SHA do PR em rascunho e do alias, executar `npm run lint`, `npm test` e `npm run build:vercel`. Verificar que o link de uma URL temporária abre a prévia estável sem repassar parâmetros de origem.

## Produção e busca

- [ ] Com autorização, configurar no escopo de produção PD_ACCOUNT_ORDERS=enabled, SUPABASE_SECRET_KEY, MERCADO_PAGO_ACCESS_TOKEN e MERCADO_PAGO_WEBHOOK_SECRET. Conferir origem canônica, OAuth, vendedor correto e endpoint /api/mercadopago/webhook. Manter credenciais de teste e recuperação temporária fora desse escopo.
- [ ] Registrar o deployment anterior para reversão. Exigir autorização explícita para promoção após as verificações. Não promover artefato construído com variáveis públicas de prévia.
- [ ] Após publicação autorizada, validar resposta 200 e canonical das URLs públicas, /robots.txt e /sitemap.xml. Conferir noindex em /sucesso e ausência de URLs privadas no sitemap.
- [ ] Verificar a propriedade da URL canônica no Search Console, conferir envios existentes antes de enviar o sitemap e inspecionar a página inicial e um guia. Registrar o estado de indexação sem prometer prazo.
