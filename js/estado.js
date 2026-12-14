// Sacola (carrinho) do cliente, salva por restaurante no navegador.
// Cada item guarda só o essencial (produto, opções escolhidas, observação e quantidade).
// Nome, preço e resumo das opções são sempre recalculados com o cardápio atual:
// se o restaurante mudar um preço ou esgotar um produto, a sacola se ajusta sozinha.
// Valores em centavos. É só uma estimativa: o preço final é recalculado no criarPedido.

import { CONFIG } from './config.js';
import { lerStorage, gravarStorage, removerStorage, gerarId } from './utils.js';
import { validarEscolhas, calcularPrecoUnitario, copiarEscolhas, resumirOpcoes } from './precos.js';

export const LIMITES_SACOLA = { itens: 50, quantidade: 99, observacao: 140 };

const chaveStorage = (restauranteId) => `${CONFIG.CHAVE_STORAGE}:carrinho:${restauranteId}`;

/** Mesmo produto + mesmas opções + mesma observação = mesmo item (soma a quantidade). */
function assinatura(produtoId, opcoesIds, observacao) {
  return [produtoId, [...opcoesIds].sort().join(','), observacao.trim().toLowerCase()].join('|');
}

function limparObservacao(texto) {
  return String(texto || '').replace(/\s+/g, ' ').trim().slice(0, LIMITES_SACOLA.observacao);
}

export function criarSacola() {
  let restauranteId = null;
  let itens = [];                 // [{ id, produto_id, opcoes_ids, observacao, quantidade, preco_visto }]
  let produtosPorId = new Map();  // cardápio atual
  const ouvintes = new Set();

  function gravar() {
    if (!restauranteId) return;
    if (itens.length) gravarStorage(chaveStorage(restauranteId), { itens });
    else removerStorage(chaveStorage(restauranteId));
  }

  function avisar() {
    ouvintes.forEach((fn) => {
      try { fn(); } catch (erro) { console.error(erro); }
    });
  }

  function lerSalvos() {
    const salvo = lerStorage(chaveStorage(restauranteId), null);
    const lista = Array.isArray(salvo?.itens) ? salvo.itens : [];
    return lista
      .filter((i) => i && typeof i.produto_id === 'string' && Array.isArray(i.opcoes_ids))
      .map((i) => ({
        id: String(i.id || gerarId()),
        produto_id: i.produto_id,
        opcoes_ids: i.opcoes_ids.map(String),
        observacao: limparObservacao(i.observacao),
        quantidade: Math.min(LIMITES_SACOLA.quantidade, Math.max(1, Math.floor(Number(i.quantidade)) || 1)),
        preco_visto: Number.isFinite(i.preco_visto) ? i.preco_visto : null,
      }))
      .slice(0, LIMITES_SACOLA.itens);
  }

  /**
   * Confere a sacola com o cardápio atual. Tira itens esgotados ou que não existem mais
   * e atualiza preços. Devolve { removidos: [nomes], precosMudaram }.
   */
  function sincronizar(cardapio) {
    produtosPorId = new Map((cardapio?.produtos || []).map((p) => [p.id, p]));
    const removidos = [];
    let precosMudaram = false;

    itens = itens.filter((item) => {
      const produto = produtosPorId.get(item.produto_id);
      if (!produto || produto.esgotado || !validarEscolhas(produto, item.opcoes_ids).ok) {
        removidos.push(produto?.nome || 'Um item');
        return false;
      }
      const preco = calcularPrecoUnitario(produto, item.opcoes_ids);
      if (item.preco_visto !== null && item.preco_visto !== preco) precosMudaram = true;
      item.preco_visto = preco;
      return true;
    });

    gravar();
    avisar();
    return { removidos, precosMudaram };
  }

  return {
    /** Troca para a sacola de outro restaurante e confere com o cardápio dele. */
    abrir(idRestaurante, cardapio) {
      restauranteId = idRestaurante;
      itens = lerSalvos();
      return sincronizar(cardapio);
    },

    sincronizar,

    /** Adiciona um item. Devolve { ok, mensagem? }. */
    adicionar(produto, opcoesIds, observacao, quantidade = 1) {
      const obs = limparObservacao(observacao);
      const qtd = Math.min(LIMITES_SACOLA.quantidade, Math.max(1, Math.floor(quantidade) || 1));
      if (!validarEscolhas(produto, opcoesIds).ok) return { ok: false, mensagem: 'Confira as opções escolhidas.' };

      const chave = assinatura(produto.id, opcoesIds, obs);
      const igual = itens.find((i) => assinatura(i.produto_id, i.opcoes_ids, i.observacao) === chave);
      if (igual) {
        igual.quantidade = Math.min(LIMITES_SACOLA.quantidade, igual.quantidade + qtd);
      } else {
        if (itens.length >= LIMITES_SACOLA.itens) {
          return { ok: false, mensagem: `A sacola pode ter no máximo ${LIMITES_SACOLA.itens} itens diferentes.` };
        }
        itens.push({
          id: gerarId(),
          produto_id: produto.id,
          opcoes_ids: [...opcoesIds],
          observacao: obs,
          quantidade: qtd,
          preco_visto: calcularPrecoUnitario(produto, opcoesIds),
        });
      }
      gravar();
      avisar();
      return { ok: true };
    },

    /** Soma (ou subtrai) da quantidade. Chegando a zero, o item sai da sacola. */
    mudarQuantidade(id, diferenca) {
      const item = itens.find((i) => i.id === id);
      if (!item) return;
      const nova = item.quantidade + diferenca;
      if (nova < 1) itens = itens.filter((i) => i !== item);
      else item.quantidade = Math.min(LIMITES_SACOLA.quantidade, nova);
      gravar();
      avisar();
    },

    remover(id) {
      itens = itens.filter((i) => i.id !== id);
      gravar();
      avisar();
    },

    limpar() {
      itens = [];
      gravar();
      avisar();
    },

    /** Itens prontos para mostrar: nome, resumo das opções, preço unitário e da linha. */
    linhas() {
      return itens
        .map((item) => {
          const produto = produtosPorId.get(item.produto_id);
          if (!produto) return null;
          const unitario = calcularPrecoUnitario(produto, item.opcoes_ids);
          return {
            id: item.id,
            produto_id: item.produto_id,
            nome: produto.nome,
            opcoes_ids: [...item.opcoes_ids],
            resumo: resumirOpcoes(copiarEscolhas(produto, item.opcoes_ids)),
            observacao: item.observacao,
            quantidade: item.quantidade,
            preco_unitario_centavos: unitario,
            total_centavos: unitario * item.quantidade,
          };
        })
        .filter(Boolean);
    },

    /** { quantidade: total de unidades, subtotal_centavos } */
    totais() {
      return this.linhas().reduce(
        (t, l) => ({ quantidade: t.quantidade + l.quantidade, subtotal_centavos: t.subtotal_centavos + l.total_centavos }),
        { quantidade: 0, subtotal_centavos: 0 },
      );
    },

    /** Avisa quando a sacola muda. Devolve a função que para de ouvir. */
    assinar(fn) {
      ouvintes.add(fn);
      return () => ouvintes.delete(fn);
    },

    /** A sacola foi mudada em outra aba: relê do navegador. */
    recarregarDoNavegador() {
      if (!restauranteId) return;
      itens = lerSalvos();
      avisar();
    },

    get chaveStorage() { return restauranteId ? chaveStorage(restauranteId) : null; },
  };
}

/* ---------- Dados do cliente (só neste aparelho, se ele deixar) ---------- */

const CHAVE_CLIENTE = `${CONFIG.CHAVE_STORAGE}:cliente`;

/** { nome, telefone, endereco: {bairro, rua, numero, complemento, referencia}, pagamento } ou null */
export function lerDadosCliente() {
  const dados = lerStorage(CHAVE_CLIENTE, null);
  return dados && typeof dados === 'object' ? dados : null;
}

export function salvarDadosCliente(dados) {
  const texto = (v, max) => String(v || '').trim().slice(0, max);
  const e = dados.endereco || {};
  gravarStorage(CHAVE_CLIENTE, {
    nome: texto(dados.nome, 80),
    telefone: texto(dados.telefone, 20),
    endereco: {
      bairro: texto(e.bairro, 80), rua: texto(e.rua, 120), numero: texto(e.numero, 20),
      complemento: texto(e.complemento, 80), referencia: texto(e.referencia, 120),
    },
    pagamento: ['pix', 'cartao', 'dinheiro'].includes(dados.pagamento) ? dados.pagamento : null,
  });
}

export function esquecerDadosCliente() {
  removerStorage(CHAVE_CLIENTE);
}

/* ---------- Último pedido feito neste aparelho (faixa "Seu pedido está…") ---------- */

const chaveUltimoPedido = (restauranteId) => `${CONFIG.CHAVE_STORAGE}:ultimo-pedido:${restauranteId}`;

export const lerUltimoPedido = (restauranteId) => lerStorage(chaveUltimoPedido(restauranteId), null);
export const guardarUltimoPedido = (restauranteId, pedido) => gravarStorage(chaveUltimoPedido(restauranteId), pedido);
export const esquecerUltimoPedido = (restauranteId) => removerStorage(chaveUltimoPedido(restauranteId));
