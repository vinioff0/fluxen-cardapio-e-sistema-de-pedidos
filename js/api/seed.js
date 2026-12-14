// Dados de exemplo da demonstração (docs/06-dados-de-exemplo.md).
// Mesmo formato das tabelas do banco (docs/03), em listas "planas".
// Preços escritos em reais aqui e convertidos para centavos.
// Ao mudar estes dados, aumente SEED_VERSAO para os navegadores recarregarem o cardápio.

export const SEED_VERSAO = 1;

const reais = (valor) => Math.round(valor * 100);

const WHATSAPP = '5548999999999';
const CHAVE_PIX = 'pix@exemplo.com.br';

const BAIRROS = [
  ['Centro (Palhoça)', 5], ['Pagani', 6], ['Pedra Branca', 7], ['Ponte do Imaruim', 7],
  ['Aririu', 8], ['Bela Vista', 8], ['Passa Vinte', 9], ['Estreito (Florianópolis)', 14],
];

/** dias: 0 = domingo ... 6 = sábado */
function horario(dias, turnos) {
  const h = {};
  for (let d = 0; d < 7; d++) h[String(d)] = dias.includes(d) ? turnos.map((t) => [...t]) : [];
  return h;
}

/** Atalho para descrever um grupo de opções. opcoes: [[nome, precoEmReais?], ...] */
const grupo = (nome, minimo, maximo, opcoes, cobranca = 'soma') => ({ nome, minimo, maximo, opcoes, cobranca });

export function criarSeed() {
  const dados = { restaurantes: [], bairros: [], categorias: [], produtos: [], grupos_opcoes: [], opcoes: [] };
  let sequencia = 0;
  const novoId = (prefixo) => `${prefixo}-${String(++sequencia).padStart(4, '0')}`;

  function restaurante(campos) {
    const r = {
      id: `rest-${campos.slug}`,
      whatsapp: WHATSAPP, chave_pix: CHAVE_PIX,
      logo_url: null, capa_url: null,
      aberto_manual: true, ativo: true,
      aceita_entrega: true, aceita_retirada: true, aceita_mesa: true,
      ...campos,
    };
    dados.restaurantes.push(r);
    BAIRROS.forEach(([nome, taxa], ordem) => {
      dados.bairros.push({ id: novoId('bai'), restaurante_id: r.id, nome, taxa_centavos: reais(taxa), ativo: true, ordem });
    });
    return r;
  }

  function categoria(r, nome, icone) {
    const ordem = dados.categorias.filter((c) => c.restaurante_id === r.id).length;
    const c = { id: novoId('cat'), restaurante_id: r.id, nome, icone, ordem, ativo: true };
    dados.categorias.push(c);
    return c;
  }

  function produto(r, cat, { nome, descricao = '', preco = 0, destaque = false, esgotado = false }, grupos = []) {
    const ordem = dados.produtos.filter((p) => p.categoria_id === cat.id).length;
    const p = {
      id: novoId('prd'), restaurante_id: r.id, categoria_id: cat.id, nome, descricao,
      preco_centavos: reais(preco), foto_url: null, destaque, esgotado, ativo: true, ordem,
    };
    dados.produtos.push(p);
    grupos.forEach((g, ordemGrupo) => {
      const grupoId = novoId('grp');
      dados.grupos_opcoes.push({
        id: grupoId, produto_id: p.id, nome: g.nome, minimo: g.minimo, maximo: g.maximo,
        cobranca: g.cobranca, ordem: ordemGrupo,
      });
      g.opcoes.forEach(([nomeOpcao, precoOpcao = 0], ordemOpcao) => {
        dados.opcoes.push({
          id: novoId('opc'), grupo_id: grupoId, nome: nomeOpcao,
          preco_centavos: reais(precoOpcao), ativo: true, ordem: ordemOpcao,
        });
      });
    });
    return p;
  }

  /* ===== 1. Brasa Burger ===== */
  const brasa = restaurante({
    slug: 'hamburgueria', nome: 'Brasa Burger', segmento: 'Hamburgueria', cor: '#ff6a1a',
    endereco: 'Rua das Brasas, 120 – Centro, Palhoça',
    horarios: horario([0, 2, 3, 4, 5, 6], [['18:00', '23:30']]),
    pedido_minimo_centavos: reais(25), tempo_entrega_min: 35, tempo_entrega_max: 50, tempo_retirada: 20,
  });
  const ponto = grupo('Ponto da carne', 1, 1, [['Mal passado'], ['Ao ponto'], ['Bem passado']]);
  const adicionais = grupo('Adicionais', 0, 5, [
    ['Bacon', 4], ['Cheddar extra', 3], ['Ovo', 2.5], ['Cebola caramelizada', 3], ['Blend extra 160g', 12],
  ]);
  const turbine = grupo('Turbine seu combo', 0, 1, [['Batata média + refri lata', 16.9]]);
  const molho = grupo('Molho extra', 0, 3, [['Barbecue', 3], ['Maionese verde', 3], ['Cheddar', 3]]);

  const burgers = categoria(brasa, 'Burgers', 'burger');
  produto(brasa, burgers, { nome: 'Brasa Clássico', descricao: 'Blend 160g, queijo prato, alface, tomate e molho da casa no pão brioche', preco: 32.9, destaque: true }, [ponto, adicionais, turbine]);
  produto(brasa, burgers, { nome: 'Brasa Bacon', descricao: 'Blend 160g, cheddar, bacon crocante e cebola caramelizada', preco: 38.9, destaque: true }, [ponto, adicionais, turbine]);
  produto(brasa, burgers, { nome: 'Duplo Smash', descricao: 'Dois smash 90g, cheddar duplo, picles e molho especial', preco: 36.9 }, [ponto, adicionais, turbine]);
  produto(brasa, burgers, { nome: 'Chicken Crispy', descricao: 'Frango empanado crocante, maionese de ervas e alface', preco: 31.9 }, [adicionais, turbine]);
  produto(brasa, burgers, { nome: 'Veggie da Brasa', descricao: 'Burger de grão-de-bico, queijo, rúcula e tomate seco', preco: 33.9 }, [adicionais, turbine]);

  const acompanhamentos = categoria(brasa, 'Acompanhamentos', 'fritas');
  produto(brasa, acompanhamentos, { nome: 'Batata frita', descricao: 'Porção 300g com sal e alecrim', preco: 18.9 }, [molho]);
  produto(brasa, acompanhamentos, { nome: 'Batata cheddar e bacon', descricao: 'Porção 300g coberta', preco: 26.9, destaque: true }, [molho]);
  produto(brasa, acompanhamentos, { nome: 'Onion rings', descricao: '12 anéis empanados', preco: 21.9 });

  const bebidasBrasa = categoria(brasa, 'Bebidas', 'bebida');
  produto(brasa, bebidasBrasa, { nome: 'Refrigerante lata', descricao: '350ml', preco: 6.5 }, [
    grupo('Sabor', 1, 1, [['Coca-Cola'], ['Coca Zero'], ['Guaraná'], ['Soda']]),
  ]);
  produto(brasa, bebidasBrasa, { nome: 'Suco natural', descricao: '400ml', preco: 9.9 }, [
    grupo('Sabor', 1, 1, [['Laranja'], ['Limão'], ['Maracujá'], ['Abacaxi com hortelã']]),
  ]);
  produto(brasa, bebidasBrasa, { nome: 'Água mineral', descricao: '500ml, com ou sem gás', preco: 4.5, esgotado: true });

  const sobremesas = categoria(brasa, 'Sobremesas', 'sobremesa');
  produto(brasa, sobremesas, { nome: 'Brownie com sorvete', descricao: 'Brownie quente com sorvete de creme', preco: 17.9 });
  produto(brasa, sobremesas, { nome: 'Milkshake', descricao: '400ml', preco: 19.9 }, [
    grupo('Sabor', 1, 1, [['Ovomaltine'], ['Morango'], ['Chocolate']]),
  ]);

  /* ===== 2. Forno da Vila ===== */
  const forno = restaurante({
    slug: 'pizzaria', nome: 'Forno da Vila', segmento: 'Pizzaria', cor: '#e63323',
    endereco: 'Av. Central, 880 – Pagani, Palhoça',
    horarios: horario([0, 2, 3, 4, 5, 6], [['18:30', '23:59']]),
    pedido_minimo_centavos: reais(40), tempo_entrega_min: 40, tempo_entrega_max: 60, tempo_retirada: 30,
    aceita_mesa: false,
  });
  const tamanhos = grupo('Tamanho', 1, 1, [
    ['Broto · 4 fatias', 39.9], ['Média · 6 fatias', 54.9], ['Grande · 8 fatias', 69.9], ['Família · 12 fatias', 89.9],
  ]);
  const borda = grupo('Borda', 0, 1, [['Catupiry', 9], ['Cheddar', 9], ['Chocolate', 11]]);
  // [nome, descrição, acréscimo do sabor especial]
  const sabores = [
    ['Margherita', 'Molho de tomate, muçarela, tomate e manjericão', 0],
    ['Calabresa', 'Calabresa fatiada, cebola e azeitonas', 0],
    ['Portuguesa', 'Presunto, ovo, cebola, ervilha e azeitonas', 0],
    ['Frango com catupiry', 'Frango desfiado temperado com catupiry', 0],
    ['Quatro queijos', 'Muçarela, provolone, parmesão e gorgonzola', 0],
    ['Pepperoni', 'Pepperoni fatiado e muçarela', 6],
    ['Lombo com abacaxi', 'Lombo canadense, abacaxi e muçarela', 6],
  ];
  // Meio a meio: cobrança "maior" = o acréscimo de sabor especial é cobrado uma vez só.
  const gruposSabores = (nome, minimo, maximo) => grupo(nome, minimo, maximo, sabores.map(([n, , extra]) => [n, extra]), 'maior');

  const salgadas = categoria(forno, 'Pizzas salgadas', 'pizza');
  produto(forno, salgadas, { nome: 'Monte sua pizza', descricao: 'Escolha o tamanho e até 2 sabores (meio a meio)', destaque: true }, [
    tamanhos, gruposSabores('Sabores', 1, 2), borda,
  ]);
  for (const [nome, descricao, extra] of sabores) {
    // A pizza de um sabor já inclui o próprio acréscimo; o 2º sabor só cobra se este for comum.
    const segundo = sabores.filter(([n]) => n !== nome).map(([n, , e]) => [n, extra > 0 ? 0 : e]);
    produto(forno, salgadas, { nome, descricao, preco: extra }, [
      tamanhos, grupo('2º sabor (meio a meio)', 0, 1, segundo, 'maior'), borda,
    ]);
  }

  const doces = categoria(forno, 'Pizzas doces', 'pizza');
  produto(forno, doces, { nome: 'Brigadeiro', descricao: 'Chocolate e granulado' }, [tamanhos, borda]);
  produto(forno, doces, { nome: 'Romeu e Julieta', descricao: 'Goiabada e queijo' }, [tamanhos, borda]);

  const bebidasForno = categoria(forno, 'Bebidas', 'bebida');
  produto(forno, bebidasForno, { nome: 'Refrigerante 2L', descricao: 'Garrafa de 2 litros', preco: 14.9 }, [
    grupo('Sabor', 1, 1, [['Coca-Cola'], ['Guaraná']]),
  ]);
  produto(forno, bebidasForno, { nome: 'Refrigerante lata', descricao: '350ml', preco: 6.5 }, [
    grupo('Sabor', 1, 1, [['Coca-Cola'], ['Coca Zero'], ['Guaraná']]),
  ]);
  produto(forno, bebidasForno, { nome: 'Cerveja long neck', descricao: 'Bem gelada', preco: 9.9 }, [
    grupo('Sabor', 1, 1, [['Heineken'], ['Stella']]),
  ]);

  const combos = categoria(forno, 'Combos', 'combo');
  produto(forno, combos, { nome: 'Combo Família', descricao: 'Pizza família de até 2 sabores + refri 2L', preco: 99.9, destaque: true }, [
    gruposSabores('Sabores', 1, 2),
    grupo('Refri 2L', 1, 1, [['Coca-Cola'], ['Guaraná']]),
  ]);

  /* ===== 3. Roxo Açaí ===== */
  const roxo = restaurante({
    slug: 'acai', nome: 'Roxo Açaí', segmento: 'Açaiteria', cor: '#7b2cbf',
    endereco: 'Rua do Açaí, 45 – Pedra Branca, Palhoça',
    horarios: horario([0, 1, 2, 3, 4, 5, 6], [['13:00', '22:00']]),
    pedido_minimo_centavos: reais(18), tempo_entrega_min: 25, tempo_entrega_max: 40, tempo_retirada: 10,
  });

  const monte = categoria(roxo, 'Monte seu açaí', 'acai');
  produto(roxo, monte, { nome: 'Açaí no copo', descricao: 'Açaí puro batido na hora', destaque: true }, [
    grupo('Tamanho', 1, 1, [['300ml', 16.9], ['500ml', 22.9], ['700ml', 28.9]]),
    grupo('Complementos grátis', 0, 4, [['Granola'], ['Banana'], ['Leite em pó'], ['Paçoca'], ['Morango'], ['Confete']]),
    grupo('Adicionais', 0, 6, [['Nutella', 5], ['Leite condensado', 2.5], ['Kiwi', 3], ['Ovomaltine', 3.5], ['Creme de ninho', 4]]),
    grupo('Calda', 0, 1, [['Chocolate'], ['Morango'], ['Caramelo']]),
  ]);

  const prontos = categoria(roxo, 'Prontos da casa', 'acai');
  produto(roxo, prontos, { nome: 'Tropical', descricao: '500ml com banana, morango, kiwi e granola', preco: 29.9, destaque: true });
  produto(roxo, prontos, { nome: 'Ninho com Nutella', descricao: '500ml com creme de ninho e Nutella', preco: 32.9, destaque: true });
  produto(roxo, prontos, { nome: 'Fit', descricao: '500ml com banana, granola e mel (sem açúcar adicionado)', preco: 27.9 });

  const bebidasRoxo = categoria(roxo, 'Bebidas', 'bebida');
  produto(roxo, bebidasRoxo, { nome: 'Água de coco', descricao: '300ml', preco: 7.9 });
  produto(roxo, bebidasRoxo, { nome: 'Smoothie', descricao: '400ml', preco: 16.9 }, [
    grupo('Sabor', 1, 1, [['Morango'], ['Manga'], ['Frutas vermelhas']]),
  ]);

  return dados;
}
