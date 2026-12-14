# 4. Design

## Direção

Mesma família visual do **Fluxen Agendamento** (moderno e urbano, tipografia forte), adaptada para comida:

- **Cardápio do cliente: tema claro.** Fundo off-white quente, para as fotos de comida e os preços se destacarem, como nos apps de delivery que o cliente já conhece. A cor de destaque de cada restaurante vem do banco (`restaurantes.cor`).
- **Painel do restaurante: tema escuro**, igual ao painel do Fluxen Agendamento. É usado por horas no balcão e na cozinha, e as cores de status saltam melhor no escuro.

## Tipografia

- Títulos: **Archivo Black** (caixa alta nos títulos grandes, letter-spacing levemente negativo).
- Texto e interface: **Space Grotesk** 400, 500 e 700.
- Preços: Space Grotesk 700 com `font-variant-numeric: tabular-nums`.
- Comanda impressa: fonte monoespaçada do sistema (`ui-monospace, Menlo, Consolas, monospace`).

## Cores

Base do cardápio (claro):
- fundo `#faf7f2`, superfície `#ffffff`, linha `#ece6dc`, texto `#1a1714`, texto suave `#6f675d`

Base do painel (escuro, igual ao agendamento):
- fundo `#09090b`, superfícies `#121215` / `#1a1a1f` / `#232329`, linha `#2a2a31`, texto `#f5f5f6`, texto suave `#9d9da8`

Destaque por restaurante (`--acc`):
- Brasa Burger `#ff6a1a`
- Forno da Vila `#e63323`
- Roxo Açaí `#7b2cbf`

O texto sobre o `--acc` precisa ter contraste AA. Calcule a luminância e use branco ou preto automaticamente (`corTextoSobre(hex)` em `utils.js`).

Cores fixas de status (iguais em todas as telas):
| status | cor |
|---|---|
| recebido / Novos | azul `#3b82f6` |
| em_preparo | âmbar `#f59e0b` |
| pronto / saiu_entrega | roxo `#8b5cf6` |
| concluido | verde `#22c55e` |
| recusado / cancelado | vermelho `#ef4444` |

## Componentes-chave

- **Card de produto:** foto à direita (quadrada, 96px no celular), texto à esquerda, preço em destaque. Nos Destaques: card vertical com foto grande.
- **Sem foto:** bloco com a cor de destaque em 12% de opacidade e a inicial do produto. Nunca uma imagem quebrada.
- **Barra de categorias:** pílulas; a ativa usa o fundo `--acc`.
- **Botão principal:** cor `--acc`, 52px de altura no celular, cantos 14px, ocupa a largura toda no rodapé.
- **Sacola no rodapé (celular):** barra flutuante com sombra, contador de itens à esquerda e total à direita.
- **Folha do produto (celular):** sobe de baixo com cantos arredondados no topo, puxador e área rolável. O botão Adicionar fica fixo embaixo.
- **Kanban do painel:** colunas com a cor do status no topo; os cards novos têm uma borda pulsando suavemente.
- **Cantos:** 14–18px nos cards, 999px nas pílulas.
- **Sombras:** suaves no tema claro (`0 6px 24px rgba(26,23,20,.08)`); quase nenhuma no escuro.

## Imagens de exemplo

- Prefira não depender de imagens externas: a demo precisa abrir rápido e nunca quebrar. Use o bloco de cor com a inicial quando não houver foto.
- Se forem usadas fotos, elas ficam em `assets/img/` (WebP, até 600px de largura, ~40 KB cada), com uso livre comprovado. Nunca use fotos de marcas reais.

## Movimento

- Transições de 150–250 ms em hover, abrir a folha e adicionar ao carrinho (o contador da sacola dá um "pulo").
- Tudo desligado com `prefers-reduced-motion: reduce`.

## Responsivo

- Celular primeiro (390px). Abaixo de 900px, a sacola vira barra no rodapé.
- Computador: cardápio em coluna central (máximo de 760px) e sacola fixa à direita (360px).
- Painel: kanban com 4 colunas a partir de 1100px; abaixo disso, abas por status.
