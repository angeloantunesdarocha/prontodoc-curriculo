# Recebimento sem transação

Base de produção 756228b. A [documentação do Mercado Pago](https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks) descreve a assinatura e o simulador. Zero é uma convenção local para o Data ID fictício usado no painel. Não é um identificador reservado documentado pelo provedor.

Após validar a assinatura HMAC e a janela de cinco minutos, somente data.id único igual a 0 pode entrar no ramo sem efeitos. Exige data.id textual "0" no corpo, live_mode booleano falso, versão v1, tipo payment, ação payment.created ou payment.updated e tipo da URL compatível se presente. O corpo não é autenticado pelo HMAC e nunca pode suprimir a consulta de um ID positivo. Não há concessão de acesso, consulta externa ou escrita para a confirmação fictícia. HTTP 200 indica apenas recebimento.

A aplicação devolve 401 para assinatura inválida, 400 para simulação inconsistente ou ID ambíguo e mantém 503 para exceções na reconciliação de pagamentos positivos. A trava comercial permanece inalterada.

Validação local com rede simulada: lint, 32 testes de lógica e rota, 1 de HTML, builds vinext e Next.js. O teste repete o zero, verifica ausência de chamadas, simula falhas 401/404/429/503 do provedor para ID positivo e exige checkout bloqueado. Nenhum novo envio oficial. A branch separada não herda a ativação de contas da antiga prévia. Sem PD_ACCOUNT_ORDERS ativo na prévia, a rota retorna 404 antes da assinatura.

A identidade do token requer verificação privada no servidor com GET /users/me e comparação do ID esperado, site MLB e ausência da marca test_user. Nunca registrar token, resposta ou identificadores. A assinatura do evento não prova titularidade do token.
