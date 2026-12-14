# 5. Etapas de desenvolvimento

Faça **uma etapa por vez**. Ao final de cada uma, teste no navegador (390px e 1280px, console sem erros), resuma o que fez e espere a aprovação.

Cada etapa tem um **prompt pronto** para colar no Claude Code.

---

## Etapa 1: base do projeto
**Entrega:** `config.js`, `utils.js`, `api/seed.js` com os 3 restaurantes, `api/api-local.js` e `api/index.js`, `css/base.css`, e os três HTML vazios carregando os módulos.

> Leia o CLAUDE.md e todos os arquivos de docs/. Faça a Etapa 1 de docs/05-etapas.md: crie a base (config, utils, seed com os dados de docs/06-dados-de-exemplo.md, api local seguindo a interface de docs/03-banco-de-dados.md, base.css com as variáveis de docs/04-design.md) e os três HTML carregando os módulos. Ainda não faça as telas. Mostre o plano antes de começar.

**Pronto quando:** no console, `await api.carregarRestaurante('hamburgueria')` devolve o cardápio completo, e `estaAberto()` funciona com horários de dois turnos.

---

## Etapa 2: cardápio do cliente
**Entrega:** topo do restaurante, troca de restaurante, faixa de demonstração, categorias fixas com destaque ao rolar, busca, destaques, cards de produto, esgotados e aviso de fechado.

> Faça a Etapa 2: a tela do cardápio do cliente (seções A1, A2 e A3 de docs/02-funcionalidades.md), seguindo docs/04-design.md. Mobile first.

**Pronto quando:** dá para navegar pelos 3 restaurantes no celular, as categorias acompanham a rolagem e a busca filtra.

---

## Etapa 3: produto e carrinho
**Entrega:** folha do produto com grupos de opções (validação de mínimo e máximo), observação, quantidade, sacola (rodapé no celular, lateral no computador), carrinho salvo por restaurante.

> Faça a Etapa 3: detalhe do produto com grupos de opções e o carrinho (seções A4 e A5). Os cálculos são em centavos.

**Pronto quando:** consigo montar uma pizza meio a meio com borda recheada e um burger com adicionais, os totais batem, e recarregar a página mantém a sacola.

---

## Etapa 4: checkout, envio e acompanhamento
**Entrega:** checkout com entrega, retirada e mesa (`?mesa=N`), bairros e taxa, pagamento com troco, validações, tela de pedido enviado, mensagem de WhatsApp e `pedido.html` com a linha do tempo.

> Faça a Etapa 4: checkout, tela de sucesso e a página de acompanhamento (seções A6, A7 e B). No modo demonstração, o criarPedido local deve recalcular os preços a partir do seed (como o servidor fará) e validar tudo.

**Pronto quando:** um pedido completo é criado, o link de acompanhamento abre e a mensagem do WhatsApp sai bem formatada.

---

## Etapa 5: painel (pedidos)
**Entrega:** login, kanban em tempo real entre abas, alerta sonoro com o botão "Ativar som", contador no título da aba, cards com tempo decorrido, aceitar, recusar com motivo, avançar status, detalhe do pedido, comanda para impressão e chave Aberto/Fechado.

> Faça a Etapa 5: o painel do restaurante, com login e a tela de pedidos (seções C1 e C2). O painel usa tema escuro. Ao mudar o status no painel, o pedido.html aberto em outra aba deve atualizar sozinho.

**Pronto quando:** com o cardápio numa aba e o painel na outra, o pedido chega com som, avanço o status e o cliente vê a mudança.

---

## Etapa 6: painel (cardápio, configurações e resumo)
**Entrega:** CRUD de categorias e produtos, chave Esgotado, editor de grupos de opções, reordenação, configurações (horários com dois turnos, bairros e taxas, mínimo, tempos, modos, cor) e resumo do dia.

> Faça a Etapa 6: as abas Cardápio, Configurações e Resumo do painel (seções C3, C4 e C5). As alterações salvas no modo demonstração precisam refletir no cardápio do cliente.

**Pronto quando:** marcar um produto como esgotado no painel o deixa cinza no cardápio, e mudar a taxa de um bairro altera o checkout.

---

## Etapa 7: acabamento e revisão
**Entrega:** estados de carregamento (skeleton), erros com "Tentar de novo", acessibilidade (foco, aria, contraste), revisão em 390px, 768px e 1280px, desempenho (sem imagens pesadas) e README com instruções.

> Faça a Etapa 7: revise o projeto inteiro contra docs/01-visao-geral.md (critérios de pronto) e docs/04-design.md. Corrija o que faltar, adicione os estados de carregamento e erro e escreva o README.md com como testar, publicar na Vercel e adaptar para um cliente novo.

**Depois desta etapa, a demonstração está pronta para o GitHub e a Vercel.**

---

## Etapa 8 (só para cliente real): Supabase
**Entrega:** `supabase/schema.sql` (tabelas, RLS, funções `criar_pedido`, `ver_pedido`, `is_admin_de`, numeração sequencial, realtime, bucket de fotos e seed), `api/api-supabase.js` com a mesma interface, upload de fotos e um passo a passo no README.

> Faça a Etapa 8: crie o supabase/schema.sql e o api-supabase.js seguindo a seção "Segurança no Supabase" de docs/03-banco-de-dados.md. O preço é sempre recalculado no servidor. Escreva no README o passo a passo para configurar o Supabase e criar o login do dono do restaurante.
