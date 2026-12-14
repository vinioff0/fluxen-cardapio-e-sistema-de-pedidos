// Regras de preço e de escolhas dos produtos (funções puras, em centavos).
// Usadas pelo carrinho (estimativa) e pelo criarPedido da demonstração (recálculo).
// O Supabase (Etapa 8) repete as mesmas regras na função criar_pedido.
//
// Formato do produto: { preco_centavos, grupos: [{ id, nome, minimo, maximo, cobranca, opcoes: [{ id, nome, preco_centavos, ativo }] }] }
// cobranca: 'soma'  -> soma o preço de todas as opções escolhidas (ex.: adicionais)
//           'maior' -> cobra só a opção mais cara do grupo (ex.: meio a meio da pizza)

const opcoesAtivas = (grupo) => (grupo.opcoes || []).filter((o) => o.ativo !== false);

/** Confere mínimo e máximo de cada grupo. Uma opção pode aparecer repetida (contador +/−). */
export function validarEscolhas(produto, opcoesIds = []) {
  const erros = [];
  const idsValidos = new Set();

  for (const grupo of produto.grupos || []) {
    const ativos = new Set(opcoesAtivas(grupo).map((o) => o.id));
    ativos.forEach((id) => idsValidos.add(id));
    const quantidade = opcoesIds.filter((id) => ativos.has(id)).length;

    if (quantidade < grupo.minimo) {
      erros.push({
        grupo_id: grupo.id,
        mensagem: grupo.minimo === 1
          ? `Escolha uma opção em "${grupo.nome}".`
          : `Escolha pelo menos ${grupo.minimo} opções em "${grupo.nome}".`,
      });
    } else if (quantidade > grupo.maximo) {
      erros.push({
        grupo_id: grupo.id,
        mensagem: `Escolha no máximo ${grupo.maximo} ${grupo.maximo === 1 ? 'opção' : 'opções'} em "${grupo.nome}".`,
      });
    }
  }

  if (opcoesIds.some((id) => !idsValidos.has(id))) {
    erros.push({ grupo_id: null, mensagem: 'Uma das opções escolhidas não está mais disponível.' });
  }
  return { ok: erros.length === 0, erros };
}

/** Preço de 1 unidade: preço base + opções (respeitando a cobrança de cada grupo). */
export function calcularPrecoUnitario(produto, opcoesIds = []) {
  let total = produto.preco_centavos || 0;
  for (const grupo of produto.grupos || []) {
    const precos = opcoesIds
      .map((id) => opcoesAtivas(grupo).find((o) => o.id === id))
      .filter(Boolean)
      .map((o) => o.preco_centavos || 0);
    if (!precos.length) continue;
    total += grupo.cobranca === 'maior' ? Math.max(...precos) : precos.reduce((a, b) => a + b, 0);
  }
  return total;
}

/**
 * Menor preço possível escolhendo só o obrigatório.
 * variavel = true quando o preço depende das escolhas (mostrar "A partir de").
 */
export function precoAPartirDe(produto) {
  let centavos = produto.preco_centavos || 0;
  let variavel = false;
  for (const grupo of produto.grupos || []) {
    if (grupo.minimo < 1) continue;
    const precos = opcoesAtivas(grupo).map((o) => o.preco_centavos || 0).sort((a, b) => a - b);
    if (!precos.length) continue;
    if (new Set(precos).size > 1) variavel = true;
    const escolhidos = precos.slice(0, grupo.minimo);
    centavos += grupo.cobranca === 'maior' ? Math.max(...escolhidos) : escolhidos.reduce((a, b) => a + b, 0);
  }
  return { centavos, variavel };
}

/** Cópia das opções escolhidas (nome e preço), para gravar no pedido. */
export function copiarEscolhas(produto, opcoesIds = []) {
  const copia = [];
  for (const id of opcoesIds) {
    for (const grupo of produto.grupos || []) {
      const opcao = opcoesAtivas(grupo).find((o) => o.id === id);
      if (opcao) {
        copia.push({ id: opcao.id, grupo: grupo.nome, nome: opcao.nome, preco_centavos: opcao.preco_centavos || 0 });
        break;
      }
    }
  }
  return copia;
}

/** Texto curto das opções: "Ao ponto, 2x Bacon, Cheddar extra" */
export function resumirOpcoes(opcoes = []) {
  const contagem = new Map();
  for (const o of opcoes) contagem.set(o.nome, (contagem.get(o.nome) || 0) + 1);
  return [...contagem].map(([nome, qtd]) => (qtd > 1 ? `${qtd}x ${nome}` : nome)).join(', ');
}
