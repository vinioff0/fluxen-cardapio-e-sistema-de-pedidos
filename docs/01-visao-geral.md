# 1. Visão geral

## Objetivo

Criar um cardápio digital com pedidos que a FLUXEN possa:
1. **Mostrar como demonstração** no site da empresa, para fechar vendas com restaurantes.
2. **Reaproveitar para cada cliente real**, trocando só os dados (nome, cores, cardápio, taxas) sem mexer no código.

## Para quem

- **Dono do restaurante (quem compra):** quer parar de anotar pedido no WhatsApp, errar menos, fugir das taxas altas dos aplicativos de entrega e ter um link bonito para pôr na bio do Instagram.
- **Cliente final (quem pede):** quer ver fotos e preços, montar o pedido rápido pelo celular e saber quando chega.

## Argumento de venda (para guiar as decisões de produto)

- "Seu próprio cardápio digital, sem pagar comissão por pedido."
- "Os pedidos chegam organizados no painel, com endereço, troco e observações. Nada de áudio no WhatsApp."
- "Funciona para entrega, retirada e mesa (QR Code na mesa)."

Toda tela deve reforçar isso: rapidez, organização e cara de produto profissional.

## Restaurantes de exemplo na demonstração

Um botão no topo troca entre eles, igual ao Fluxen Agendamento:

| Slug | Nome fictício | Segmento | Cor de destaque |
|---|---|---|---|
| `hamburgueria` | Brasa Burger | Hamburgueria | laranja-fogo |
| `pizzaria` | Forno da Vila | Pizzaria | vermelho-tomate |
| `acai` | Roxo Açaí | Açaiteria | roxo-açaí |

O cardápio completo de cada um está em `06-dados-de-exemplo.md`.

## Escopo da primeira versão (MVP)

Entra:
- Cardápio com categorias, busca, fotos, destaques e itens esgotados.
- Produto com **adicionais** (ex.: bacon extra +R$ 4,00), **escolhas obrigatórias** (ex.: ponto da carne, sabor 1 e sabor 2 da pizza) e observação.
- Carrinho fixo no rodapé (celular) ou lateral (computador).
- Checkout com 3 modos: **Entrega**, **Retirada** e **Mesa** (`?mesa=5` vindo do QR Code).
- Taxa de entrega por bairro, pedido mínimo, tempo estimado.
- Pagamento informado: Pix (na entrega), cartão na entrega, dinheiro com troco.
- Restaurante aberto ou fechado (por horário e por botão manual). Fechado: cardápio visível, pedido bloqueado.
- Página de acompanhamento do pedido com status em tempo real.
- Botão para enviar o resumo do pedido também pelo WhatsApp do restaurante.
- Painel: login, quadro de pedidos em tempo real com alerta sonoro, mudança de status, impressão da comanda, gestão do cardápio, configurações e resumo do dia.

Fica para depois (não fazer agora):
- Pix online automático (Mercado Pago) e cartão online.
- Cupons de desconto e programa de fidelidade.
- Integração com impressora térmica direta (por enquanto, imprimir comanda pelo navegador).
- Notificação automática por API do WhatsApp.
- Vários usuários por restaurante (garçom, cozinha) e cálculo de entrega por distância.
- Um dono por restaurante, cada um vendo só o seu painel (multiempresa real). Ver nota em `03-banco-de-dados.md`.

## Critérios de pronto para a demonstração

- Um prospect consegue, em menos de 1 minuto, abrir o cardápio, montar um pedido com adicionais, finalizar e ver o pedido chegar no painel aberto em outra aba, com som.
- Funciona bem em celular (390px) e computador.
- Nenhum erro no console.
- Faixa "Modo demonstração" visível no topo.
