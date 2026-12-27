# ProntoDoc Currículo — validação antes da publicação

## Prévia

- [ ] Conferir o SHA do PR em rascunho e o SHA do alias estável na Vercel.
- [ ] Executar `npm run lint`, `npm test` e `npm run build:vercel`.
- [ ] Em Meus documentos → Conta e nuvem, entrar com a conta de teste confirmada. Em Minhas compras, distinguir histórico local e plano liberado.
- [ ] Verificar o pedido já aberto no sandbox e o painel do vendedor de teste antes de considerar outro checkout. Se existir pagamento, reconciliá-lo pelo fluxo oficial. Nunca associar por e-mail ou editar o estado no banco.
- [ ] Se não houver pagamento para o pedido vinculado, obter autorização específica para uma transação de teste. Confirmar comprador e vendedor fictícios distintos. Interromper diante de conta real, cobrança real ou verificação que exige intervenção.
- [ ] Confirmar webhook autenticado, valor, moeda, vendedor, referência e uma única tentativa aprovada por ID. Verificar redelivery sem duplicação e rejeição de evento antigo.
- [ ] Abrir sessão independente sem histórico, entrar na mesma conta e conferir apenas o PDF adquirido, sem marca. Confirmar bloqueio após sair e em outra conta de teste autorizada. Validar estorno e chargeback com fixtures isoladas.
- [ ] Revalidar editor, importação, prévia multipágina, áudio, entrevista, transcrição e PDF em telas pequenas e grandes.

## Produção e busca

- [ ] Com autorização, configurar no escopo de produção PD_ACCOUNT_ORDERS=enabled, SUPABASE_SECRET_KEY, MERCADO_PAGO_ACCESS_TOKEN e MERCADO_PAGO_WEBHOOK_SECRET. Conferir origem canônica, OAuth, vendedor correto e endpoint /api/mercadopago/webhook. Manter credenciais de teste e recuperação temporária fora desse escopo.
- [ ] Registrar o deployment anterior para reversão. Exigir autorização explícita para promoção após as verificações. Não promover artefato construído com variáveis públicas de prévia.
- [ ] Após publicação autorizada, validar resposta 200 e canonical das URLs públicas, /robots.txt e /sitemap.xml. Conferir noindex em /sucesso e ausência de URLs privadas no sitemap.
- [ ] Verificar a propriedade da URL canônica no Search Console, conferir envios existentes antes de enviar o sitemap e inspecionar a página inicial e um guia. Registrar o estado de indexação sem prometer prazo.
