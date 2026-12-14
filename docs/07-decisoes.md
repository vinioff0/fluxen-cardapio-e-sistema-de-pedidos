# 7. Decisões tomadas (complementam a especificação)

Pontos que a especificação deixava em aberto, decididos com o dono do projeto em 13/12/2026. Quando houver conflito com os documentos 01 a 06, vale o que está aqui.

## Cardápio e preços

1. **Pizza de um sabor só** (ex.: "Calabresa"): tem os grupos Tamanho, **2º sabor (meio a meio)** (opcional, máximo 1) e Borda. Pepperoni e Lombo com abacaxi têm preço base de R$ 6,00 (o acréscimo de sabor especial).
2. **Meio a meio com sabores especiais**: o acréscimo de R$ 6,00 é cobrado **uma vez só**, mesmo que os dois sabores sejam especiais. Para isso os grupos de opções ganharam o campo **`cobranca`**:
   - `soma` (padrão): soma o preço de todas as opções escolhidas (ex.: adicionais);
   - `maior`: cobra só a opção mais cara do grupo (ex.: sabores da pizza).
   A função `criar_pedido` do Supabase (Etapa 8) precisa seguir a mesma regra.
3. **Combo Família**: sem borda; sabores especiais cobram +R$ 6,00 (uma vez).
4. **Pedido mínimo**: vale **só para entrega** e compara o **subtotal** (sem a taxa de entrega).
5. **Pizzas doces**: Tamanho (mesma tabela das salgadas) e Borda, sem meio a meio.

## Checkout e status

6. **Pedido na mesa**: pede só o nome; o WhatsApp é opcional. O pagamento é **"Pagar no caixa"** (valor `caixa` no campo `pagamento`, usado só na mesa).
7. **`?mesa=N` num restaurante sem mesa** (ex.: Forno da Vila): o parâmetro é ignorado e o cardápio abre normal.
8. **Troco**: aceita valor **igual ou maior** que o total e há a opção "Não preciso de troco" (troco vazio).
9. **Linha do tempo da mesa**: 4 etapas: Recebido → Em preparo → Pronto → Servido.
10. **Resumo do dia**: faturamento, ticket médio, top produtos e divisões contam todos os pedidos do dia **menos recusados e cancelados**. Recusados aparecem na coluna "Concluídos hoje" com etiqueta vermelha.

## Demonstração

11. **Dados editados no painel** ficam salvos no `localStorage`, junto com os pedidos, para refletirem no cardápio aberto em outra aba. Há a função `restaurarDemonstracao()` (botão "Restaurar dados da demonstração") que volta tudo ao original.
12. **Pedidos de exemplo**: gerados uma vez por dia para cada restaurante, na primeira vez que o painel (ou um pedido novo) precisa deles. São marcados com `exemplo: true` e numerados a partir de #0401.
13. **A demo é aberta por link**, não dentro de um iframe no site da FLUXEN (alguns navegadores bloqueiam o `localStorage` em iframe).
14. **Botão de venda** "Quero um cardápio assim" na faixa de demonstração, apontando para `CONFIG.FLUXEN_LINK` (vazio = botão escondido). Falta definir o link.
15. **Sem fotos**: os produtos usam o bloco colorido com um ícone desenhado em SVG por categoria. Para isso as categorias têm o campo **`icone`** (`burger`, `fritas`, `bebida`, `sobremesa`, `pizza`, `combo`, `acai`, `prato`).
16. **Visual**: segue `04-design.md` (o projeto Fluxen Agendamento não foi compartilhado como referência).

## Organização

17. O projeto usa Git, com uma versão salva (commit) ao fim de cada etapa.
18. As regras de preço ficam em `js/precos.js` (funções puras usadas pelo carrinho e pelo `criarPedido` da demonstração).

## Etapa 2

19. **Contraste da cor de destaque**: botões e pílulas usam `--acc`, que é a cor do restaurante escurecida automaticamente até o texto ter contraste AA (4,5:1). A capa e os ícones usam a cor original (`--acc-capa`). Ex.: o vermelho da pizzaria `#e63323` vira `#df3122` nos botões.
20. **Clique no produto antes da Etapa 3**: mostra um aviso rápido dizendo que o detalhe chega na próxima etapa.
21. **Troca de restaurante na demonstração**: muda o endereço para `?r=slug` sem recarregar a página; o botão Voltar do navegador funciona.

## Etapa 3

22. **Controles das opções**: rádio quando só dá para escolher 1 (grupos opcionais ganham a opção "Nenhuma"); contador +/− para opções pagas que podem repetir (ex.: 2x Bacon); caixinha para opções grátis ou sabores. No grupo que define o preço (ex.: Tamanho), cada opção mostra o preço final.
23. **Botão "Adicionar" com escolha faltando**: fica apagado mas clicável; ao clicar, rola até o grupo pendente, que treme e mostra "Escolha 1 opção para continuar".
24. **Restaurante fechado**: dá para abrir os produtos, mas o botão mostra "Fechado agora · abre às…" e não adiciona.
25. **Sacola salva e cardápio que mudou**: ao abrir o cardápio (ou quando o painel muda algo), a sacola recalcula os preços e tira itens esgotados, com um aviso. Item igual (mesmas opções e observação) soma a quantidade.
26. **Taxa de entrega na sacola**: aparece como "escolha o bairro no próximo passo"; o valor entra no checkout (Etapa 4). O aviso de pedido mínimo vale para entrega.
27. O botão "Restaurar demonstração" do painel também esvazia as sacolas salvas no navegador.

## Etapa 4

28. **Lembrar meus dados**: no checkout, a caixinha "Lembrar meus dados neste aparelho" já vem marcada. Guarda nome, WhatsApp, bairro, endereço e forma de pagamento só neste navegador. Desmarcar apaga.
29. **Faixa "Seu pedido"**: enquanto o último pedido feito neste aparelho não terminar, o topo do cardápio mostra "Seu pedido #0411 · Em preparo · Acompanhar". Some sozinha quando o pedido é concluído, recusado ou cancelado.
30. **Pagamento**: três opções, Pix (chave mostrada, pago na entrega ou retirada), **Cartão (crédito ou débito)** numa opção só, e Dinheiro com campo de troco. Na mesa é só "Pagar no caixa". Nada é cobrado online.
31. **Mensagem do WhatsApp**: o pedido já chega ao painel sem o WhatsApp. O botão "Enviar pelo WhatsApp" na tela de sucesso é opcional e manda o resumo pronto (itens, total, endereço, pagamento e o link de acompanhamento). Na demonstração o número é o de exemplo `5548999999999`.
32. **Linha do tempo do acompanhamento**: entrega tem 4 passos (Recebido, Em preparo, Saiu para entrega, Entregue); retirada e mesa trocam o 3º e o 4º passo por "Pronto" e "Retirado/Servido". Pedido recusado ou cancelado mostra o motivo no lugar da linha do tempo.
33. **Privacidade do acompanhamento**: a página `pedido.html?codigo=...` mostra só o primeiro nome, o bairro e os itens, nunca o telefone nem o endereço completo. O código é longo e impossível de adivinhar.
34. **Servidor local**: o arquivo `serve.json` faz o `npx serve` abrir `pedido.html?codigo=...` sem perder o código (por padrão ele redirecionava para `/pedido` e o código sumia). Na Vercel isso não muda nada.
