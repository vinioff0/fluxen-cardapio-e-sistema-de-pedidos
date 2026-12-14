# 2. Funcionalidades e telas

## A. Cardápio do cliente (`index.html`)

### A1. Topo do restaurante
- Capa (faixa colorida ou imagem), logo em círculo (pode ser a inicial estilizada), nome, segmento.
- Selo **Aberto agora** / **Fechado · abre às 18:00**, com cor.
- Linha de informações: tempo estimado (ex.: 35–50 min), taxa de entrega "a partir de R$ X", pedido mínimo.
- Se a URL tiver `?mesa=N`, mostrar o selo "Mesa N" e travar o modo do pedido em **Mesa**.
- Na demonstração: botões de troca de restaurante no topo (Hamburgueria / Pizzaria / Açaí) e a faixa "Modo demonstração".

### A2. Navegação do cardápio
- Barra de categorias fixa no topo ao rolar, rolável na horizontal. Clicar rola até a seção, e a categoria visível fica destacada.
- Campo de busca que filtra produtos por nome e descrição.
- Seção **Destaques** no início (produtos marcados como destaque), em cards maiores.

### A3. Card de produto
- Foto (ou bloco de cor com ícone, se não houver foto), nome, descrição curta (2 linhas no máximo), preço.
- "A partir de R$ X" quando o preço depende das escolhas (ex.: pizza por tamanho).
- Produto esgotado: cinza, com a etiqueta "Esgotado" e sem clique.
- Clicar abre o detalhe do produto.

### A4. Detalhe do produto (modal no computador, tela cheia de baixo para cima no celular)
- Foto grande, nome, descrição completa, preço base.
- **Grupos de opções**, cada um com:
  - nome (ex.: "Ponto da carne", "Adicionais", "Escolha o 2º sabor"),
  - mínimo e máximo de escolhas (obrigatório se mínimo ≥ 1; mostrar a etiqueta "Obrigatório"),
  - opções com preço extra (pode ser R$ 0),
  - tipo de controle: rádio quando máximo = 1, checkbox ou contador +/− quando máximo > 1.
- Campo "Alguma observação?" (ex.: sem cebola), até 140 caracteres.
- Contador de quantidade e botão **Adicionar · R$ total**, que só fica ativo quando os grupos obrigatórios estão completos. Se faltar algo, o botão rola até o grupo pendente e o destaca.

### A5. Carrinho
- Celular: barra fixa no rodapé "Ver sacola · 3 itens · R$ 87,00". Clicar abre a sacola.
- Computador: coluna lateral fixa.
- Lista de itens com as opções escolhidas em texto menor, observação, contador +/− e remover.
- Subtotal, taxa de entrega (quando já souber o bairro) e total.
- Aviso de pedido mínimo ("Faltam R$ 12,00 para o pedido mínimo").
- O carrinho persiste no `localStorage` por restaurante (se o cliente recarregar, não perde).

### A6. Checkout (finalizar pedido)
Passos numa única tela, em blocos:
1. **Como você quer receber?** Entrega / Retirada (e Mesa, se veio pelo QR Code).
2. **Seus dados:** nome e WhatsApp (com máscara).
3. **Endereço (só para entrega):** bairro (lista com taxa ao lado de cada um), rua, número, complemento e referência. Bairro fora da lista: "Não entregamos nesse bairro ainda".
4. **Pagamento:** Pix (pagar na entrega ou retirada, mostrando a chave Pix do restaurante para copiar), Cartão na entrega (crédito ou débito), Dinheiro (campo "Troco para quanto?", que deve ser maior que o total).
5. **Resumo:** itens, subtotal, taxa, total e tempo estimado.
6. Botão **Fazer pedido · R$ total**.

Validações: campos obrigatórios, telefone com DDD, restaurante aberto, pedido mínimo e itens ainda disponíveis (se um item esgotou enquanto o cliente montava, avisar e remover).

### A7. Pedido enviado
- Número curto do pedido (ex.: **#0427**), status "Recebido", tempo estimado.
- Botão **Acompanhar pedido** (vai para `pedido.html?codigo=...`).
- Botão **Enviar pelo WhatsApp**: abre o `wa.me` do restaurante com o resumo do pedido formatado.
- Esvazia o carrinho.

## B. Acompanhamento (`pedido.html?codigo=...`)

- Linha do tempo com 4 etapas, a atual destacada:
  - Entrega: Recebido → Em preparo → Saiu para entrega → Entregue
  - Retirada: Recebido → Em preparo → Pronto para retirar → Retirado
  - Mesa: Recebido → Em preparo → Servido
- Atualiza sozinho (tempo real no Supabase e evento `storage` na demonstração).
- Se o pedido for **recusado/cancelado**, mostrar a mensagem e o botão para falar com o restaurante no WhatsApp.
- Resumo do pedido e botão para falar com o restaurante.
- O `codigo` é um identificador longo e impossível de adivinhar (uuid). A página não mostra endereço nem telefone completos.

## C. Painel do restaurante (`painel.html`)

### C1. Login
- E-mail e senha. Na demonstração, já vem preenchido e qualquer valor entra.
- Abas do painel: **Pedidos**, **Cardápio**, **Configurações**, **Resumo**.
- No topo: nome do restaurante, chave **Aberto / Fechado** (liga e desliga manualmente o recebimento de pedidos) e Sair.

### C2. Pedidos (tela principal)
- Quadro em colunas (kanban): **Novos** · **Em preparo** · **Prontos / Em entrega** · **Concluídos hoje**. No celular, as colunas viram abas.
- Card do pedido: número, tempo desde que chegou (ex.: "há 4 min", que fica laranja depois de 10 min e vermelho depois de 20 min em Novos), modo (ícone de entrega, retirada ou mesa N), nome do cliente, itens resumidos, total e forma de pagamento (troco em destaque).
- Ações no card: **Aceitar** (vai para Em preparo), **Recusar** (pede o motivo num diálogo próprio), **Avançar status**, **Imprimir comanda**.
- Clicar abre o detalhe completo: itens com opções e observações, endereço completo com botão "Abrir no Maps", telefone com botão de WhatsApp, pagamento e troco, horário.
- **Pedido novo:** som de alerta (um arquivo curto ou um som gerado pela Web Audio API), card piscando suavemente, contador na aba do navegador ("(2) Novos pedidos") e um aviso na tela. Precisa de um botão "Ativar som", porque os navegadores bloqueiam áudio até o primeiro clique.
- **Imprimir comanda:** abre o layout de cupom (80mm, fonte monoespaçada) e chama `window.print()`. Comanda com número, data/hora, modo, cliente, endereço, itens com opções e observações, totais, pagamento e troco.

### C3. Cardápio (gestão)
- Lista por categoria, com arrastar ou setas para reordenar categorias e produtos.
- Criar, editar e excluir categoria.
- Criar e editar produto: nome, descrição, preço, foto (na demo: URL ou nenhuma; no real: upload no Supabase Storage), categoria, destaque, ativo.
- Chave rápida **Esgotado** em cada produto, sem abrir a edição. É o recurso mais usado no dia a dia.
- Editor de grupos de opções do produto: nome do grupo, mínimo, máximo, e opções com preço extra.

### C4. Configurações
- Dados: nome, WhatsApp, chave Pix, endereço do restaurante (aparece em Retirada).
- Funcionamento: horário por dia da semana (pode ter dois turnos, ex.: 11h–14h e 18h–23h).
- Entrega: lista de bairros com taxa, pedido mínimo, tempo estimado de entrega e de retirada.
- Aparência: cor de destaque e logo.
- Modos ativos: entrega, retirada e mesa (cada um liga e desliga).

### C5. Resumo do dia
- Pedidos do dia, faturamento, ticket médio, pedidos cancelados.
- Top 5 produtos mais vendidos (barras horizontais simples).
- Divisão por modo (entrega, retirada, mesa) e por forma de pagamento.
- Seletor de data (hoje, ontem ou uma data).

## Estados e mensagens importantes

- Carregando: esqueleto (skeleton) nos cards, sem tela branca.
- Sem internet ou erro ao enviar: mensagem clara e botão "Tentar de novo". Não perder o carrinho.
- Restaurante fechado: banner no topo, botão de pedido desativado e "Abre hoje às 18:00".
- Status do pedido em português, sempre com a mesma cor em todas as telas (ver `04-design.md`).
