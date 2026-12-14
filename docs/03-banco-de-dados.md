# 3. Dados, interface da API e banco (Supabase)

O modo demonstração e o Supabase usam **o mesmo formato de dados**. Escreva primeiro o modo demonstração seguindo este modelo. O `supabase/schema.sql` só é criado na etapa de Supabase.

## Tabelas

### `restaurantes`
| campo | tipo | observação |
|---|---|---|
| id | uuid | chave |
| slug | text único | usado na URL `?r=hamburgueria` |
| nome, segmento | text | |
| whatsapp | text | só números, com 55 + DDD |
| chave_pix | text | opcional |
| endereco | text | aparece em Retirada |
| cor | text | hex da cor de destaque |
| logo_url, capa_url | text | opcionais |
| aberto_manual | boolean | chave Aberto/Fechado do painel (padrão true) |
| horarios | jsonb | `{ "0": [], "1": [["11:00","14:00"],["18:00","23:00"]], ... }` (0 = domingo) |
| pedido_minimo_centavos | int | |
| tempo_entrega_min, tempo_entrega_max | int | minutos |
| tempo_retirada | int | minutos |
| aceita_entrega, aceita_retirada, aceita_mesa | boolean | |
| ativo | boolean | |

### `bairros`
id, restaurante_id, nome, taxa_centavos, ativo, ordem

### `categorias`
id, restaurante_id, nome, ordem, ativo

### `produtos`
id, restaurante_id, categoria_id, nome, descricao, preco_centavos, foto_url, destaque (bool), esgotado (bool), ativo (bool), ordem

### `grupos_opcoes`
id, produto_id, nome, minimo (int), maximo (int), ordem
- Exemplo: "Ponto da carne" (min 1, max 1), "Adicionais" (min 0, max 5).

### `opcoes`
id, grupo_id, nome, preco_centavos (pode ser 0), ativo, ordem

### `pedidos`
| campo | tipo | observação |
|---|---|---|
| id | uuid | também é o `codigo` de acompanhamento |
| numero | int | sequencial por restaurante (#0427), exibido ao cliente |
| restaurante_id | uuid | |
| modo | text | `entrega` · `retirada` · `mesa` |
| mesa | int | quando modo = mesa |
| cliente_nome, cliente_telefone | text | |
| endereco | jsonb | `{bairro_id, bairro, rua, numero, complemento, referencia}` |
| pagamento | text | `pix` · `cartao` · `dinheiro` |
| troco_para_centavos | int | quando dinheiro |
| subtotal_centavos, taxa_entrega_centavos, total_centavos | int | **calculados no servidor** |
| status | text | ver abaixo |
| motivo_recusa | text | |
| observacao | text | observação geral do pedido |
| criado_em, atualizado_em | timestamptz | |

### `pedido_itens`
id, pedido_id, produto_id, nome_produto (cópia), quantidade, preco_unitario_centavos (base + opções), opcoes (jsonb com a cópia de nome e preço de cada opção escolhida), observacao

> Os nomes e preços são **copiados** para o pedido, para que editar o cardápio depois não altere pedidos antigos.

### `admins`
user_id (referência a auth.users), restaurante_id (nulo = admin geral da FLUXEN, vê todos)

## Status do pedido

`recebido` → `em_preparo` → `pronto` (retirada/mesa) ou `saiu_entrega` (entrega) → `concluido`
Saídas alternativas: `recusado` (pelo restaurante, com motivo) e `cancelado`.

Texto exibido por modo:
| status | Entrega | Retirada | Mesa |
|---|---|---|---|
| recebido | Recebido | Recebido | Recebido |
| em_preparo | Em preparo | Em preparo | Em preparo |
| pronto | — | Pronto para retirar | Pronto |
| saiu_entrega | Saiu para entrega | — | — |
| concluido | Entregue | Retirado | Servido |

## Interface da API (igual nos dois modos)

Todas as funções são `async`. Valores em centavos.

**Cliente**
- `listarRestaurantes()` → `[{id, slug, nome, segmento, cor}]`
- `carregarRestaurante(slug)` → `{restaurante, bairros, categorias, produtos}` (produtos com `grupos[].opcoes[]` aninhados)
- `estaAberto(restaurante, agora)` → `{aberto: bool, proximaAbertura: 'hoje às 18:00' | null}` (função pura em `utils.js`, usada pelos dois modos)
- `criarPedido(dados)` → `{id, numero, total_centavos, tempo_estimado}`
  - `dados = {restaurante_id, modo, mesa?, cliente_nome, cliente_telefone, endereco?, pagamento, troco_para_centavos?, observacao?, itens:[{produto_id, quantidade, opcoes_ids:[...], observacao}]}`
  - Lança `Error('FECHADO')`, `Error('ESGOTADO:<produto_id>')`, `Error('MINIMO')`, `Error('BAIRRO')` ou uma mensagem legível.
- `acompanharPedido(codigo)` → `{numero, status, modo, motivo_recusa, itens, total_centavos, criado_em, restaurante:{nome, whatsapp}}`
- `assinarPedido(codigo, callback)` → função para cancelar a assinatura

**Painel**
- `sessao()`, `login(email, senha)`, `logout()`
- `listarPedidos(restaurante_id, dia)` → pedidos completos com itens
- `mudarStatus(pedido_id, status, motivo?)`
- `assinarPedidos(restaurante_id, callback)` → recebe `{tipo:'INSERT'|'UPDATE', pedido}`
- `salvarCategoria`, `excluirCategoria`, `salvarProduto`, `excluirProduto`, `alternarEsgotado(produto_id, bool)`, `reordenar(tabela, ids[])`
- `salvarConfiguracoes(restaurante_id, campos)`, `salvarBairros(restaurante_id, bairros[])`
- `resumoDoDia(restaurante_id, dia)` → `{pedidos, faturamento_centavos, ticket_medio_centavos, cancelados, top_produtos[], por_modo{}, por_pagamento{}}`

## Segurança no Supabase (etapa final)

- **RLS ligado em todas as tabelas.**
- Público (anon): lê restaurantes, bairros, categorias, produtos, grupos e opções **ativos**. Não lê pedidos.
- Criar pedido **só pela função `criar_pedido(jsonb)`** (`security definer`), que:
  - confere se o restaurante está ativo e aberto (manual + horário) e se o modo está habilitado;
  - busca no banco o preço de cada produto e opção (ignora qualquer preço vindo do navegador);
  - valida mínimo e máximo de cada grupo de opções, item esgotado ou inativo, bairro atendido e pedido mínimo;
  - calcula subtotal, taxa e total, gera o `numero` sequencial por restaurante, grava pedido e itens e devolve `{id, numero, total_centavos}`;
  - limita os tamanhos (nome ≤ 80, observação ≤ 140 por item e 300 no pedido, no máximo 50 itens).
- Acompanhar pedido **só pela função `ver_pedido(uuid)`**, que devolve status e resumo, sem telefone e sem endereço completo.
- Realtime para o cliente: assinar mudanças com filtro `id=eq.<codigo>` não funciona para anon por causa do RLS. Use polling a cada 15 s chamando `ver_pedido`, ou um canal broadcast. Decidir na etapa de Supabase.
- Admin: função `is_admin_de(restaurante_id)`. O admin geral (restaurante_id nulo) vê todos, e o dono vê só o seu. Políticas de leitura e escrita usam essa função.
- Fotos: bucket público `produtos` no Supabase Storage. Upload só por admin do restaurante.
- Realtime do painel: tabela `pedidos` adicionada na publicação `supabase_realtime`.

## Multiempresa (já preparado, usado no projeto real)

A coluna `admins.restaurante_id` já permite que cada dono veja só o próprio restaurante. Na demonstração, o login entra como admin geral e pode trocar de restaurante.
