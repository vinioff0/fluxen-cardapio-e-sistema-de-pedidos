# 6. Dados de exemplo (demonstração)

Restaurantes **fictícios**. Os preços estão em reais aqui; no `seed.js`, converta para centavos.

> **Importante para a demo:** um prospect pode abrir o link às 10h da manhã, quando uma hamburgueria estaria fechada. Por isso, em `config.js` crie `DEMO_SEMPRE_ABERTO: true`. Com ele ligado no modo demonstração, os restaurantes aparecem abertos em qualquer horário. Os horários reais continuam no seed e aparecem nas informações. A chave Aberto/Fechado do painel continua funcionando, para mostrar o recurso.

## Bairros de entrega (os mesmos nos 3)
| Bairro | Taxa |
|---|---|
| Centro (Palhoça) | R$ 5,00 |
| Pagani | R$ 6,00 |
| Pedra Branca | R$ 7,00 |
| Ponte do Imaruim | R$ 7,00 |
| Aririu | R$ 8,00 |
| Bela Vista | R$ 8,00 |
| Passa Vinte | R$ 9,00 |
| Estreito (Florianópolis) | R$ 14,00 |

WhatsApp de todos: `5548999999999` · Chave Pix: `pix@exemplo.com.br`

---

## 1. Brasa Burger (`hamburgueria`)
Cor `#ff6a1a` · Ter a Dom, 18:00–23:30 · Pedido mínimo R$ 25,00 · Entrega 35–50 min · Retirada 20 min · Entrega, retirada e mesa
Endereço: Rua das Brasas, 120 – Centro, Palhoça

**Burgers**
| Produto | Descrição | Preço | Destaque |
|---|---|---|---|
| Brasa Clássico | Blend 160g, queijo prato, alface, tomate e molho da casa no pão brioche | 32,90 | ✔ |
| Brasa Bacon | Blend 160g, cheddar, bacon crocante e cebola caramelizada | 38,90 | ✔ |
| Duplo Smash | Dois smash 90g, cheddar duplo, picles e molho especial | 36,90 | |
| Chicken Crispy | Frango empanado crocante, maionese de ervas e alface | 31,90 | |
| Veggie da Brasa | Burger de grão-de-bico, queijo, rúcula e tomate seco | 33,90 | |

Grupos de opções dos burgers (exceto Veggie e Chicken no "Ponto"):
- **Ponto da carne** (mín 1, máx 1): Mal passado, Ao ponto, Bem passado: R$ 0
- **Adicionais** (mín 0, máx 5): Bacon +4,00 · Cheddar extra +3,00 · Ovo +2,50 · Cebola caramelizada +3,00 · Blend extra 160g +12,00
- **Turbine seu combo** (mín 0, máx 1): Batata média + refri lata +16,90

**Acompanhamentos**
| Batata frita | Porção 300g com sal e alecrim | 18,90 |
| Batata cheddar e bacon | Porção 300g coberta | 26,90 | ✔ |
| Onion rings | 12 anéis empanados | 21,90 |
- Batatas: **Molho extra** (mín 0, máx 3): Barbecue, Maionese verde, Cheddar: +3,00 cada

**Bebidas**
| Refrigerante lata | 350ml | 6,50 |
- **Sabor** (mín 1, máx 1): Coca-Cola, Coca Zero, Guaraná, Soda
| Suco natural | 400ml | 9,90 |
- **Sabor** (mín 1, máx 1): Laranja, Limão, Maracujá, Abacaxi com hortelã
| Água mineral | 500ml, com ou sem gás | 4,50 | (deixe **esgotado** para mostrar o recurso)

**Sobremesas**
| Brownie com sorvete | Brownie quente com sorvete de creme | 17,90 |
| Milkshake | 400ml | 19,90 |
- **Sabor** (mín 1, máx 1): Ovomaltine, Morango, Chocolate

---

## 2. Forno da Vila (`pizzaria`)
Cor `#e63323` · Ter a Dom, 18:30–23:59 · Pedido mínimo R$ 40,00 · Entrega 40–60 min · Retirada 30 min · Entrega e retirada (mesa desligada)
Endereço: Av. Central, 880 – Pagani, Palhoça

**Pizzas salgadas** (o preço base é o da média. O tamanho muda o preço. Mostrar "a partir de")
Sabores: Margherita, Calabresa, Portuguesa, Frango com catupiry, Quatro queijos, Pepperoni, Lombo com abacaxi
Produto único **"Monte sua pizza"** (destaque) + cada sabor também como produto individual. Preço base R$ 0, e o valor vem do tamanho:
- **Tamanho** (mín 1, máx 1): Broto 4 fatias 39,90 · Média 6 fatias 54,90 · Grande 8 fatias 69,90 · Família 12 fatias 89,90
- **Sabores** (mín 1, máx 2, para meio a meio): lista dos sabores, R$ 0 (Pepperoni e Lombo com abacaxi +6,00)
- **Borda** (mín 0, máx 1): Catupiry +9,00 · Cheddar +9,00 · Chocolate +11,00

**Pizzas doces**
| Brigadeiro | Chocolate e granulado | mesma tabela de tamanhos |
| Romeu e Julieta | Goiabada e queijo | mesma tabela de tamanhos |

**Bebidas**
| Refrigerante 2L | | 14,90 | Sabor: Coca-Cola, Guaraná |
| Refrigerante lata | | 6,50 | Sabor: Coca-Cola, Coca Zero, Guaraná |
| Cerveja long neck | | 9,90 | Sabor: Heineken, Stella |

**Combos**
| Combo Família | Pizza família de até 2 sabores + refri 2L | 99,90 | ✔ | com os grupos Sabores (mín 1, máx 2) e Refri (mín 1, máx 1) |

---

## 3. Roxo Açaí (`acai`)
Cor `#7b2cbf` · Seg a Dom, 13:00–22:00 · Pedido mínimo R$ 18,00 · Entrega 25–40 min · Retirada 10 min · Entrega, retirada e mesa
Endereço: Rua do Açaí, 45 – Pedra Branca, Palhoça

**Monte seu açaí** (destaque)
| Açaí no copo | Açaí puro batido na hora | preço pelo tamanho |
- **Tamanho** (mín 1, máx 1): 300ml 16,90 · 500ml 22,90 · 700ml 28,90
- **Complementos grátis** (mín 0, máx 4): Granola, Banana, Leite em pó, Paçoca, Morango, Confete
- **Adicionais** (mín 0, máx 6): Nutella +5,00 · Leite condensado +2,50 · Kiwi +3,00 · Ovomaltine +3,50 · Creme de ninho +4,00
- **Calda** (mín 0, máx 1): Chocolate, Morango, Caramelo: R$ 0

**Prontos da casa**
| Tropical | 500ml com banana, morango, kiwi e granola | 29,90 | ✔ |
| Ninho com Nutella | 500ml com creme de ninho e Nutella | 32,90 | ✔ |
| Fit | 500ml com banana, granola e mel (sem açúcar adicionado) | 27,90 |

**Bebidas**
| Água de coco | 300ml | 7,90 |
| Smoothie | 400ml | 16,90 | Sabor: Morango, Manga, Frutas vermelhas |

---

## Pedidos de exemplo no painel

Ao abrir o painel na demonstração pela primeira vez, gere pedidos de **hoje** para o restaurante selecionado, para o quadro nunca abrir vazio:
- 2 em **Novos** (um de entrega com troco para R$ 100, um de mesa 4)
- 2 em **Em preparo**
- 1 em **Saiu para entrega**
- 4 em **Concluídos** (para o resumo do dia ter números)
- 1 **Recusado** (motivo: "Fora da área de entrega")

Use nomes fictícios variados (ex.: Ana Souza, Bruno Lima, Carla Mendes, Diego Rocha, Elisa Prado, Felipe Araújo, Gabi Nunes, Hugo Reis) e horários distribuídos ao longo do expediente.
