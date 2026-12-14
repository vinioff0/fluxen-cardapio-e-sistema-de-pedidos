// API do MODO DEMONSTRAÇÃO.
// Guarda cardápio e pedidos no localStorage (com queda para memória) e simula o tempo real
// entre abas com o evento "storage". Mesma interface do api-supabase.js (docs/03).
// O criarPedido recalcula tudo a partir do cardápio salvo, como a função do servidor fará.

import { CONFIG } from '../config.js';
import { criarSeed, SEED_VERSAO } from './seed.js';
import {
  estaAberto, diaISO, partesNoFuso, gerarId, clonar, hexValido,
  normalizarTelefone, telefoneValido, textoTempoEstimado, STATUS_VALIDOS,
  lerStorage, gravarStorage, removerStorage, limparStorage,
} from '../utils.js';
import { validarEscolhas, calcularPrecoUnitario, copiarEscolhas } from '../precos.js';

const PREFIXO = `${CONFIG.CHAVE_STORAGE}:`;
const CHAVES = {
  dados: `${PREFIXO}dados`,
  pedidos: `${PREFIXO}pedidos`,
  sessao: `${PREFIXO}sessao`,
};
const EVENTO_INTERNO = 'fluxen:dados-mudaram';
const DIAS_GUARDADOS = 30;
const LIMITES = { nome: 80, obsItem: 140, obsPedido: 300, itens: 50, quantidade: 99 };

/* ---------- Armazenamento e avisos entre abas ---------- */

function avisar(chave) {
  // O evento "storage" só chega nas OUTRAS abas; este avisa a própria aba.
  window.dispatchEvent(new CustomEvent(EVENTO_INTERNO, { detail: { chave } }));
}

/** Chama fn sempre que a chave mudar (nesta aba ou em outra). Devolve a função para parar. */
function ouvirMudancas(chave, fn) {
  const aoMudarStorage = (e) => { if (e.key === chave || e.key === null) fn(); };
  const aoMudarInterno = (e) => { if (e.detail?.chave === chave) fn(); };
  window.addEventListener('storage', aoMudarStorage);
  window.addEventListener(EVENTO_INTERNO, aoMudarInterno);
  return () => {
    window.removeEventListener('storage', aoMudarStorage);
    window.removeEventListener(EVENTO_INTERNO, aoMudarInterno);
  };
}

function lerDados() {
  let dados = lerStorage(CHAVES.dados);
  if (!dados || dados.versao !== SEED_VERSAO || !Array.isArray(dados.restaurantes)) {
    dados = { versao: SEED_VERSAO, ...criarSeed() };
    gravarStorage(CHAVES.dados, dados);
  }
  return dados;
}

function gravarDados(dados) {
  gravarStorage(CHAVES.dados, dados);
  avisar(CHAVES.dados);
}

function lerPedidos() {
  const guardado = lerStorage(CHAVES.pedidos);
  return {
    pedidos: Array.isArray(guardado?.pedidos) ? guardado.pedidos : [],
    contadores: guardado?.contadores || {},
    exemplos: guardado?.exemplos || {},
  };
}

function gravarPedidos(loja) {
  const limite = Date.now() - DIAS_GUARDADOS * 86400000;
  loja.pedidos = loja.pedidos.filter((p) => new Date(p.criado_em).getTime() >= limite);
  gravarStorage(CHAVES.pedidos, loja);
  avisar(CHAVES.pedidos);
}

/* ---------- Montagem do cardápio ---------- */

const porOrdem = (a, b) => (a.ordem ?? 0) - (b.ordem ?? 0);

function acharRestaurante(dados, id) {
  const r = dados.restaurantes.find((x) => x.id === id);
  if (!r) throw new Error('Restaurante não encontrado.');
  return r;
}

function montarProduto(dados, produto, incluirInativos = false) {
  const grupos = dados.grupos_opcoes
    .filter((g) => g.produto_id === produto.id)
    .sort(porOrdem)
    .map((g) => ({
      ...g,
      opcoes: dados.opcoes
        .filter((o) => o.grupo_id === g.id && (incluirInativos || o.ativo))
        .sort(porOrdem)
        .map((o) => ({ ...o })),
    }));
  return { ...produto, grupos };
}

function montarCardapio(dados, restaurante, incluirInativos = false) {
  const rid = restaurante.id;
  const categorias = dados.categorias
    .filter((c) => c.restaurante_id === rid && (incluirInativos || c.ativo))
    .sort(porOrdem);
  const ordemCategoria = new Map(categorias.map((c, i) => [c.id, i]));
  const produtos = dados.produtos
    .filter((p) => p.restaurante_id === rid && ordemCategoria.has(p.categoria_id) && (incluirInativos || p.ativo))
    .sort((a, b) => ordemCategoria.get(a.categoria_id) - ordemCategoria.get(b.categoria_id) || porOrdem(a, b))
    .map((p) => montarProduto(dados, p, incluirInativos));
  const bairros = dados.bairros
    .filter((b) => b.restaurante_id === rid && (incluirInativos || b.ativo))
    .sort(porOrdem);
  return clonar({ restaurante, bairros, categorias, produtos });
}

/* ---------- Pedidos de exemplo (o painel nunca abre vazio) ---------- */

const NOMES_EXEMPLO = [
  'Ana Souza', 'Bruno Lima', 'Carla Mendes', 'Diego Rocha', 'Elisa Prado',
  'Felipe Araújo', 'Gabi Nunes', 'Hugo Reis', 'Iara Campos', 'João Pedro Alves',
];
const RUAS_EXEMPLO = ['Rua das Gaivotas', 'Rua João Pereira', 'Av. das Palmeiras', 'Rua Sete de Setembro', 'Rua dos Pescadores'];

/** Escolhe o obrigatório de cada grupo; com "extra", também um adicional. */
function escolhasDeExemplo(produto, extra) {
  const ids = [];
  for (const g of produto.grupos) {
    const qtd = Math.max(g.minimo, extra && g.minimo === 0 && g.maximo > 1 ? 1 : 0);
    ids.push(...g.opcoes.slice(0, qtd).map((o) => o.id));
  }
  return ids;
}

function gerarExemplos(dados, loja, restaurante, agora) {
  const { produtos, bairros } = montarCardapio(dados, restaurante);
  const disponiveis = produtos.filter((p) => !p.esgotado);
  if (!disponiveis.length) return;
  const bairrosPerto = bairros.slice(0, -1);
  const bairroLonge = bairros[bairros.length - 1];
  const temMesa = restaurante.aceita_mesa;

  // minutos atrás, do mais antigo para o mais novo
  const planos = [
    { status: 'concluido', modo: 'entrega', min: 200, pagamento: 'pix' },
    { status: 'concluido', modo: 'retirada', min: 170, pagamento: 'cartao' },
    { status: 'concluido', modo: temMesa ? 'mesa' : 'retirada', mesa: 2, min: 140, pagamento: temMesa ? 'caixa' : 'pix' },
    { status: 'recusado', modo: 'entrega', min: 120, pagamento: 'dinheiro', longe: true, motivo: 'Fora da área de entrega' },
    { status: 'concluido', modo: 'entrega', min: 95, pagamento: 'cartao' },
    { status: 'saiu_entrega', modo: 'entrega', min: 48, pagamento: 'pix' },
    { status: 'em_preparo', modo: 'retirada', min: 26, pagamento: 'pix' },
    { status: 'em_preparo', modo: 'entrega', min: 17, pagamento: 'cartao', obs: 'Interfone com defeito, me liga quando chegar' },
    { status: 'recebido', modo: 'entrega', min: 12, pagamento: 'dinheiro', troco: 10000, um: true },
    { status: 'recebido', modo: temMesa ? 'mesa' : 'retirada', mesa: 4, min: 3, pagamento: temMesa ? 'caixa' : 'pix' },
  ];

  // Se ainda for cedo (logo depois da meia-noite), encolhe os horários para caberem no dia.
  const p = partesNoFuso(agora);
  const minutosHoje = p.hora * 60 + p.minuto;
  const fator = Math.min(1, Math.max(0, minutosHoje - 1) / 210);
  const rid = restaurante.id;

  planos.forEach((plano, k) => {
    const criado = new Date(agora.getTime() - plano.min * fator * 60000);
    const qtdItens = plano.um ? 1 : 1 + (k % 3);
    const itens = [];
    for (let j = 0; j < qtdItens; j++) {
      const produto = disponiveis[(k * 2 + j * 3) % disponiveis.length];
      const opcoesIds = escolhasDeExemplo(produto, j === 0 && !plano.um);
      const quantidade = j === 1 && k % 2 === 0 ? 2 : 1;
      itens.push({
        id: gerarId(), produto_id: produto.id, nome_produto: produto.nome, quantidade,
        preco_unitario_centavos: calcularPrecoUnitario(produto, opcoesIds),
        opcoes: copiarEscolhas(produto, opcoesIds),
        observacao: k === 8 && j === 0 ? 'Sem cebola, por favor' : '',
      });
    }
    const subtotal = itens.reduce((s, i) => s + i.preco_unitario_centavos * i.quantidade, 0);
    const bairro = plano.longe ? bairroLonge : bairrosPerto[k % bairrosPerto.length];
    const taxa = plano.modo === 'entrega' && bairro ? bairro.taxa_centavos : 0;
    const total = subtotal + taxa;
    let troco = null;
    if (plano.pagamento === 'dinheiro') {
      troco = plano.troco && plano.troco >= total ? plano.troco : Math.ceil((total + 1) / 5000) * 5000;
    }
    const finalizado = plano.status !== 'recebido';
    const atualizado = finalizado ? new Date(Math.min(agora.getTime(), criado.getTime() + 20 * 60000 * fator)) : criado;

    loja.contadores[rid] = (loja.contadores[rid] || 400) + 1;
    loja.pedidos.push({
      id: gerarId(),
      numero: loja.contadores[rid],
      restaurante_id: rid,
      modo: plano.modo,
      mesa: plano.modo === 'mesa' ? plano.mesa : null,
      cliente_nome: NOMES_EXEMPLO[k],
      cliente_telefone: `48991${String(234500 + k * 17).padStart(6, '0')}`,
      endereco: plano.modo === 'entrega' && bairro ? {
        bairro_id: bairro.id, bairro: bairro.nome,
        rua: RUAS_EXEMPLO[k % RUAS_EXEMPLO.length], numero: String(100 + k * 37),
        complemento: k % 2 ? `Apto ${200 + k}` : '', referencia: k === 5 ? 'Portão azul' : '',
      } : null,
      pagamento: plano.pagamento,
      troco_para_centavos: troco,
      subtotal_centavos: subtotal,
      taxa_entrega_centavos: taxa,
      total_centavos: total,
      status: plano.status,
      motivo_recusa: plano.motivo || null,
      observacao: plano.obs || '',
      criado_em: criado.toISOString(),
      atualizado_em: atualizado.toISOString(),
      exemplo: true,
      itens,
    });
  });
}

/** Gera os pedidos de exemplo de hoje, uma vez por dia por restaurante. Devolve true se gerou. */
function garantirExemplos(dados, loja, restauranteId, agora = new Date()) {
  const hoje = diaISO(agora);
  if (loja.exemplos[restauranteId] === hoje) return false;
  const restaurante = dados.restaurantes.find((r) => r.id === restauranteId);
  if (!restaurante) return false;
  gerarExemplos(dados, loja, restaurante, agora);
  loja.exemplos[restauranteId] = hoje;
  return true;
}

/* ---------- Validação do pedido (o "servidor" da demonstração) ---------- */

const textoLimpo = (valor, limite) => String(valor ?? '').trim().slice(0, limite);

function validarEMontarPedido(dados, entrada) {
  const restaurante = acharRestaurante(dados, entrada?.restaurante_id);
  if (!estaAberto(restaurante).aberto) throw new Error('FECHADO');

  const modo = entrada.modo;
  const modoAceito = { entrega: restaurante.aceita_entrega, retirada: restaurante.aceita_retirada, mesa: restaurante.aceita_mesa }[modo];
  if (!modoAceito) throw new Error('Este restaurante não está aceitando pedidos nesse modo.');

  let mesa = null;
  if (modo === 'mesa') {
    mesa = Number(entrada.mesa);
    if (!Number.isInteger(mesa) || mesa < 1 || mesa > 999) throw new Error('Número da mesa inválido.');
  }

  const clienteNome = textoLimpo(entrada.cliente_nome, LIMITES.nome);
  if (clienteNome.length < 2) throw new Error('Informe seu nome.');
  const telefone = normalizarTelefone(entrada.cliente_telefone);
  if (modo !== 'mesa' || telefone) {
    if (!telefoneValido(telefone)) throw new Error('Informe um WhatsApp válido, com DDD.');
  }

  // Itens: preços sempre vindos do cardápio salvo, nunca do navegador.
  const itensEntrada = Array.isArray(entrada.itens) ? entrada.itens : [];
  if (!itensEntrada.length) throw new Error('Sua sacola está vazia.');
  if (itensEntrada.length > LIMITES.itens) throw new Error(`O pedido pode ter no máximo ${LIMITES.itens} itens.`);

  const itens = itensEntrada.map((item) => {
    const base = dados.produtos.find((p) => p.id === item?.produto_id && p.restaurante_id === restaurante.id);
    const categoria = base && dados.categorias.find((c) => c.id === base.categoria_id);
    if (!base || !base.ativo || base.esgotado || !categoria?.ativo) throw new Error(`ESGOTADO:${item?.produto_id}`);
    const produto = montarProduto(dados, base);

    const quantidade = Number(item.quantidade);
    if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > LIMITES.quantidade) {
      throw new Error(`Quantidade inválida em "${produto.nome}".`);
    }
    const opcoesIds = Array.isArray(item.opcoes_ids) ? item.opcoes_ids.map(String) : [];
    const validacao = validarEscolhas(produto, opcoesIds);
    if (!validacao.ok) throw new Error(`${produto.nome}: ${validacao.erros[0].mensagem}`);

    return {
      id: gerarId(),
      produto_id: produto.id,
      nome_produto: produto.nome,
      quantidade,
      preco_unitario_centavos: calcularPrecoUnitario(produto, opcoesIds),
      opcoes: copiarEscolhas(produto, opcoesIds),
      observacao: textoLimpo(item.observacao, LIMITES.obsItem),
    };
  });
  const subtotal = itens.reduce((soma, i) => soma + i.preco_unitario_centavos * i.quantidade, 0);

  let endereco = null;
  let taxa = 0;
  if (modo === 'entrega') {
    const e = entrada.endereco || {};
    const bairro = dados.bairros.find((b) => b.id === e.bairro_id && b.restaurante_id === restaurante.id && b.ativo);
    if (!bairro) throw new Error('BAIRRO');
    endereco = {
      bairro_id: bairro.id, bairro: bairro.nome,
      rua: textoLimpo(e.rua, 120), numero: textoLimpo(e.numero, 20),
      complemento: textoLimpo(e.complemento, 80), referencia: textoLimpo(e.referencia, 120),
    };
    if (!endereco.rua || !endereco.numero) throw new Error('Informe a rua e o número para entrega.');
    taxa = bairro.taxa_centavos;
    // Pedido mínimo vale só para entrega e compara o subtotal (sem a taxa).
    if (subtotal < restaurante.pedido_minimo_centavos) throw new Error('MINIMO');
  }
  const total = subtotal + taxa;

  const pagamento = modo === 'mesa' ? 'caixa' : entrada.pagamento;
  if (!['pix', 'cartao', 'dinheiro', 'caixa'].includes(pagamento) || (pagamento === 'caixa' && modo !== 'mesa')) {
    throw new Error('Escolha a forma de pagamento.');
  }
  let troco = null;
  if (pagamento === 'dinheiro' && entrada.troco_para_centavos !== null && entrada.troco_para_centavos !== undefined && entrada.troco_para_centavos !== '') {
    troco = Number(entrada.troco_para_centavos);
    if (!Number.isInteger(troco) || troco < total) throw new Error('O troco precisa ser para um valor igual ou maior que o total.');
  }

  const agora = new Date().toISOString();
  return {
    restaurante,
    pedido: {
      id: gerarId(),
      numero: 0, // definido ao gravar
      restaurante_id: restaurante.id,
      modo,
      mesa,
      cliente_nome: clienteNome,
      cliente_telefone: telefone,
      endereco,
      pagamento,
      troco_para_centavos: troco,
      subtotal_centavos: subtotal,
      taxa_entrega_centavos: taxa,
      total_centavos: total,
      status: 'recebido',
      motivo_recusa: null,
      observacao: textoLimpo(entrada.observacao, LIMITES.obsPedido),
      criado_em: agora,
      atualizado_em: agora,
      exemplo: false,
      itens,
    },
  };
}

/** Resumo que o cliente pode ver (sem telefone e sem endereço completo). */
function resumoPublico(pedido, restaurante) {
  return {
    id: pedido.id,
    numero: pedido.numero,
    status: pedido.status,
    modo: pedido.modo,
    mesa: pedido.mesa,
    motivo_recusa: pedido.motivo_recusa,
    cliente_nome: pedido.cliente_nome.split(' ')[0],
    bairro: pedido.endereco?.bairro || null,
    pagamento: pedido.pagamento,
    troco_para_centavos: pedido.troco_para_centavos,
    itens: pedido.itens.map((i) => ({
      nome_produto: i.nome_produto, quantidade: i.quantidade,
      preco_unitario_centavos: i.preco_unitario_centavos,
      opcoes: i.opcoes.map((o) => ({ grupo: o.grupo, nome: o.nome })),
      observacao: i.observacao,
    })),
    subtotal_centavos: pedido.subtotal_centavos,
    taxa_entrega_centavos: pedido.taxa_entrega_centavos,
    total_centavos: pedido.total_centavos,
    observacao: pedido.observacao,
    criado_em: pedido.criado_em,
    atualizado_em: pedido.atualizado_em,
    tempo_estimado: textoTempoEstimado(restaurante, pedido.modo),
    restaurante: {
      nome: restaurante.nome, slug: restaurante.slug, whatsapp: restaurante.whatsapp,
      cor: restaurante.cor, endereco: pedido.modo === 'retirada' ? restaurante.endereco : null,
    },
  };
}

/* ---------- Validações do painel ---------- */

function inteiroNaoNegativo(valor, campo) {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < 0) throw new Error(`Valor inválido em "${campo}".`);
  return n;
}

function validarHorarios(horarios) {
  const hora = /^([01]\d|2[0-3]):[0-5]\d$/;
  const limpo = {};
  for (let d = 0; d < 7; d++) {
    const turnos = horarios?.[String(d)] ?? [];
    if (!Array.isArray(turnos) || turnos.length > 2) throw new Error('Cada dia pode ter no máximo 2 turnos.');
    limpo[String(d)] = turnos.map((t) => {
      if (!Array.isArray(t) || !hora.test(t[0]) || !hora.test(t[1]) || t[0] === t[1]) throw new Error('Horário inválido. Use o formato 18:00.');
      return [t[0], t[1]];
    });
  }
  return limpo;
}

/* ---------- Dia e resumo ---------- */

function pedidosDoDia(loja, restauranteId, dia) {
  return loja.pedidos.filter((p) => p.restaurante_id === restauranteId && diaISO(p.criado_em) === dia);
}

/* ====================================================================== */

export const api = {
  modo: 'demonstracao',

  /* ----- Cliente ----- */

  async listarRestaurantes() {
    return lerDados().restaurantes
      .filter((r) => r.ativo)
      .map(({ id, slug, nome, segmento, cor }) => ({ id, slug, nome, segmento, cor }));
  },

  /** { restaurante, bairros, categorias, produtos } com produtos[].grupos[].opcoes[] */
  async carregarRestaurante(slug, { incluirInativos = false } = {}) {
    const dados = lerDados();
    const restaurante = dados.restaurantes.find((r) => r.slug === slug && (incluirInativos || r.ativo));
    if (!restaurante) throw new Error('Restaurante não encontrado.');
    return montarCardapio(dados, restaurante, incluirInativos);
  },

  estaAberto(restaurante, agora = new Date()) {
    return estaAberto(restaurante, agora);
  },

  async criarPedido(entrada) {
    const dados = lerDados();
    const { restaurante, pedido } = validarEMontarPedido(dados, entrada);
    const loja = lerPedidos();
    garantirExemplos(dados, loja, restaurante.id);
    loja.contadores[restaurante.id] = (loja.contadores[restaurante.id] || 400) + 1;
    pedido.numero = loja.contadores[restaurante.id];
    loja.pedidos.push(pedido);
    gravarPedidos(loja);
    return {
      id: pedido.id,
      numero: pedido.numero,
      total_centavos: pedido.total_centavos,
      tempo_estimado: textoTempoEstimado(restaurante, pedido.modo),
    };
  },

  async acompanharPedido(codigo) {
    const pedido = lerPedidos().pedidos.find((p) => p.id === codigo);
    if (!pedido) throw new Error('Pedido não encontrado.');
    const restaurante = lerDados().restaurantes.find((r) => r.id === pedido.restaurante_id);
    if (!restaurante) throw new Error('Pedido não encontrado.');
    return resumoPublico(pedido, restaurante);
  },

  /** callback(resumo) a cada mudança do pedido. Devolve a função para cancelar. */
  assinarPedido(codigo, callback) {
    let ultimaVersao = lerPedidos().pedidos.find((p) => p.id === codigo)?.atualizado_em ?? null;
    return ouvirMudancas(CHAVES.pedidos, async () => {
      const pedido = lerPedidos().pedidos.find((p) => p.id === codigo);
      if (!pedido || pedido.atualizado_em === ultimaVersao) return;
      ultimaVersao = pedido.atualizado_em;
      try { callback(await api.acompanharPedido(codigo)); } catch (erro) { console.warn(erro); }
    });
  },

  /* ----- Painel: sessão ----- */

  async sessao() {
    return lerStorage(CHAVES.sessao);
  },

  /** Na demonstração qualquer e-mail e senha entram, como admin geral (vê todos os restaurantes). */
  async login(email, _senha) {
    const sessao = { email: String(email || 'demo@fluxen.com.br').trim(), restaurante_id: null, criado_em: new Date().toISOString() };
    gravarStorage(CHAVES.sessao, sessao);
    return sessao;
  },

  async logout() {
    removerStorage(CHAVES.sessao);
  },

  /* ----- Painel: pedidos ----- */

  /** Pedidos completos do dia ('2026-12-13'; padrão = hoje), do mais novo para o mais antigo. */
  async listarPedidos(restauranteId, dia = diaISO()) {
    const dados = lerDados();
    acharRestaurante(dados, restauranteId);
    const loja = lerPedidos();
    if (dia === diaISO() && garantirExemplos(dados, loja, restauranteId)) gravarPedidos(loja);
    return clonar(pedidosDoDia(loja, restauranteId, dia).sort((a, b) => b.criado_em.localeCompare(a.criado_em)));
  },

  async mudarStatus(pedidoId, status, motivo = '') {
    if (!STATUS_VALIDOS.includes(status)) throw new Error('Status inválido.');
    const loja = lerPedidos();
    const pedido = loja.pedidos.find((p) => p.id === pedidoId);
    if (!pedido) throw new Error('Pedido não encontrado.');
    if ((status === 'recusado' || status === 'cancelado') && !String(motivo).trim()) {
      throw new Error('Informe o motivo.');
    }
    pedido.status = status;
    pedido.motivo_recusa = status === 'recusado' || status === 'cancelado' ? textoLimpo(motivo, 200) : null;
    pedido.atualizado_em = new Date().toISOString();
    gravarPedidos(loja);
    return clonar(pedido);
  },

  /** callback({ tipo: 'INSERT' | 'UPDATE', pedido }) para pedidos novos ou alterados. */
  assinarPedidos(restauranteId, callback) {
    const versoes = new Map(
      lerPedidos().pedidos.filter((p) => p.restaurante_id === restauranteId).map((p) => [p.id, p.atualizado_em]),
    );
    return ouvirMudancas(CHAVES.pedidos, () => {
      for (const pedido of lerPedidos().pedidos) {
        if (pedido.restaurante_id !== restauranteId) continue;
        const anterior = versoes.get(pedido.id);
        if (anterior === pedido.atualizado_em) continue;
        versoes.set(pedido.id, pedido.atualizado_em);
        callback({ tipo: anterior === undefined ? 'INSERT' : 'UPDATE', pedido: clonar(pedido) });
      }
    });
  },

  /* ----- Painel: cardápio ----- */

  async salvarCategoria(categoria) {
    const dados = lerDados();
    const nome = textoLimpo(categoria?.nome, 60);
    if (!nome) throw new Error('Informe o nome da categoria.');
    let c = dados.categorias.find((x) => x.id === categoria.id);
    if (c) {
      Object.assign(c, { nome, ativo: categoria.ativo ?? c.ativo, icone: categoria.icone ?? c.icone });
    } else {
      acharRestaurante(dados, categoria.restaurante_id);
      const irmas = dados.categorias.filter((x) => x.restaurante_id === categoria.restaurante_id);
      c = {
        id: gerarId(), restaurante_id: categoria.restaurante_id, nome, icone: categoria.icone || 'prato',
        ordem: irmas.length ? Math.max(...irmas.map((x) => x.ordem)) + 1 : 0, ativo: categoria.ativo ?? true,
      };
      dados.categorias.push(c);
    }
    gravarDados(dados);
    return clonar(c);
  },

  async excluirCategoria(id) {
    const dados = lerDados();
    if (dados.produtos.some((p) => p.categoria_id === id)) {
      throw new Error('Esta categoria ainda tem produtos. Mova ou exclua os produtos antes.');
    }
    dados.categorias = dados.categorias.filter((c) => c.id !== id);
    gravarDados(dados);
  },

  /** Cria ou edita um produto. Se vier "grupos", substitui todos os grupos e opções dele. */
  async salvarProduto(produto) {
    const dados = lerDados();
    const nome = textoLimpo(produto?.nome, LIMITES.nome);
    if (!nome) throw new Error('Informe o nome do produto.');
    const preco = inteiroNaoNegativo(produto.preco_centavos ?? 0, 'Preço');
    let p = dados.produtos.find((x) => x.id === produto.id);
    const restauranteId = p ? p.restaurante_id : produto.restaurante_id;
    acharRestaurante(dados, restauranteId);
    const categoria = dados.categorias.find((c) => c.id === (produto.categoria_id ?? p?.categoria_id) && c.restaurante_id === restauranteId);
    if (!categoria) throw new Error('Escolha uma categoria.');

    const campos = {
      nome,
      descricao: textoLimpo(produto.descricao ?? p?.descricao, 300),
      preco_centavos: preco,
      foto_url: textoLimpo(produto.foto_url ?? p?.foto_url, 500) || null,
      destaque: Boolean(produto.destaque ?? p?.destaque),
      esgotado: Boolean(produto.esgotado ?? p?.esgotado),
      ativo: produto.ativo === undefined ? (p?.ativo ?? true) : Boolean(produto.ativo),
    };
    if (p) {
      if (p.categoria_id !== categoria.id) {
        const irmaos = dados.produtos.filter((x) => x.categoria_id === categoria.id);
        p.ordem = irmaos.length ? Math.max(...irmaos.map((x) => x.ordem)) + 1 : 0;
      }
      Object.assign(p, campos, { categoria_id: categoria.id });
    } else {
      const irmaos = dados.produtos.filter((x) => x.categoria_id === categoria.id);
      p = {
        id: gerarId(), restaurante_id: restauranteId, categoria_id: categoria.id, ...campos,
        ordem: irmaos.length ? Math.max(...irmaos.map((x) => x.ordem)) + 1 : 0,
      };
      dados.produtos.push(p);
    }

    if (Array.isArray(produto.grupos)) {
      const novosGrupos = [];
      const novasOpcoes = [];
      produto.grupos.forEach((g, ordemGrupo) => {
        const nomeGrupo = textoLimpo(g?.nome, 60);
        if (!nomeGrupo) throw new Error('Todo grupo de opções precisa de um nome.');
        const minimo = inteiroNaoNegativo(g.minimo ?? 0, 'Mínimo');
        const maximo = inteiroNaoNegativo(g.maximo ?? 1, 'Máximo');
        const opcoes = Array.isArray(g.opcoes) ? g.opcoes : [];
        if (maximo < 1 || minimo > maximo) throw new Error(`Em "${nomeGrupo}", o máximo deve ser pelo menos 1 e maior ou igual ao mínimo.`);
        if (!opcoes.length) throw new Error(`O grupo "${nomeGrupo}" precisa de pelo menos uma opção.`);
        const grupoId = g.id || gerarId();
        novosGrupos.push({
          id: grupoId, produto_id: p.id, nome: nomeGrupo, minimo, maximo,
          cobranca: g.cobranca === 'maior' ? 'maior' : 'soma', ordem: ordemGrupo,
        });
        opcoes.forEach((o, ordemOpcao) => {
          const nomeOpcao = textoLimpo(o?.nome, 60);
          if (!nomeOpcao) throw new Error(`Há uma opção sem nome em "${nomeGrupo}".`);
          novasOpcoes.push({
            id: o.id || gerarId(), grupo_id: grupoId, nome: nomeOpcao,
            preco_centavos: inteiroNaoNegativo(o.preco_centavos ?? 0, 'Preço da opção'),
            ativo: o.ativo ?? true, ordem: ordemOpcao,
          });
        });
      });
      const gruposAntigos = new Set(dados.grupos_opcoes.filter((g) => g.produto_id === p.id).map((g) => g.id));
      dados.grupos_opcoes = dados.grupos_opcoes.filter((g) => g.produto_id !== p.id).concat(novosGrupos);
      dados.opcoes = dados.opcoes.filter((o) => !gruposAntigos.has(o.grupo_id)).concat(novasOpcoes);
    }

    gravarDados(dados);
    return clonar(montarProduto(dados, p, true));
  },

  async excluirProduto(id) {
    const dados = lerDados();
    const grupos = new Set(dados.grupos_opcoes.filter((g) => g.produto_id === id).map((g) => g.id));
    dados.produtos = dados.produtos.filter((p) => p.id !== id);
    dados.grupos_opcoes = dados.grupos_opcoes.filter((g) => g.produto_id !== id);
    dados.opcoes = dados.opcoes.filter((o) => !grupos.has(o.grupo_id));
    gravarDados(dados);
  },

  async alternarEsgotado(produtoId, esgotado) {
    const dados = lerDados();
    const p = dados.produtos.find((x) => x.id === produtoId);
    if (!p) throw new Error('Produto não encontrado.');
    p.esgotado = Boolean(esgotado);
    gravarDados(dados);
    return clonar(p);
  },

  /** Salva a nova ordem: ids na ordem desejada. */
  async reordenar(tabela, ids) {
    const permitidas = ['categorias', 'produtos', 'bairros', 'grupos_opcoes', 'opcoes'];
    if (!permitidas.includes(tabela)) throw new Error('Tabela inválida.');
    const dados = lerDados();
    const posicao = new Map(ids.map((id, i) => [id, i]));
    for (const item of dados[tabela]) if (posicao.has(item.id)) item.ordem = posicao.get(item.id);
    gravarDados(dados);
  },

  /* ----- Painel: configurações ----- */

  async salvarConfiguracoes(restauranteId, campos) {
    const dados = lerDados();
    const r = acharRestaurante(dados, restauranteId);
    const c = campos || {};
    const novo = {};
    if ('nome' in c) { novo.nome = textoLimpo(c.nome, 80); if (!novo.nome) throw new Error('Informe o nome do restaurante.'); }
    if ('segmento' in c) novo.segmento = textoLimpo(c.segmento, 40);
    if ('whatsapp' in c) {
      const numero = normalizarTelefone(c.whatsapp);
      if (!telefoneValido(numero)) throw new Error('WhatsApp inválido. Use DDD + número.');
      novo.whatsapp = `55${numero}`;
    }
    if ('chave_pix' in c) novo.chave_pix = textoLimpo(c.chave_pix, 120);
    if ('endereco' in c) novo.endereco = textoLimpo(c.endereco, 200);
    if ('cor' in c) { if (!hexValido(c.cor)) throw new Error('Cor inválida.'); novo.cor = c.cor; }
    if ('logo_url' in c) novo.logo_url = textoLimpo(c.logo_url, 500) || null;
    if ('capa_url' in c) novo.capa_url = textoLimpo(c.capa_url, 500) || null;
    if ('aberto_manual' in c) novo.aberto_manual = Boolean(c.aberto_manual);
    if ('horarios' in c) novo.horarios = validarHorarios(c.horarios);
    for (const campo of ['pedido_minimo_centavos', 'tempo_entrega_min', 'tempo_entrega_max', 'tempo_retirada']) {
      if (campo in c) novo[campo] = inteiroNaoNegativo(c[campo], campo);
    }
    for (const campo of ['aceita_entrega', 'aceita_retirada', 'aceita_mesa']) {
      if (campo in c) novo[campo] = Boolean(c[campo]);
    }
    const resultado = { ...r, ...novo };
    if (resultado.tempo_entrega_max < resultado.tempo_entrega_min) throw new Error('O tempo máximo de entrega deve ser maior que o mínimo.');
    if (!resultado.aceita_entrega && !resultado.aceita_retirada && !resultado.aceita_mesa) throw new Error('Deixe pelo menos um modo de pedido ativo.');
    Object.assign(r, novo);
    gravarDados(dados);
    return clonar(r);
  },

  /** Substitui a lista de bairros do restaurante (a ordem da lista vira a ordem de exibição). */
  async salvarBairros(restauranteId, bairros) {
    const dados = lerDados();
    acharRestaurante(dados, restauranteId);
    const novos = (Array.isArray(bairros) ? bairros : []).map((b, ordem) => {
      const nome = textoLimpo(b?.nome, 60);
      if (!nome) throw new Error('Todo bairro precisa de um nome.');
      return {
        id: b.id || gerarId(), restaurante_id: restauranteId, nome,
        taxa_centavos: inteiroNaoNegativo(b.taxa_centavos ?? 0, 'Taxa'),
        ativo: b.ativo ?? true, ordem,
      };
    });
    dados.bairros = dados.bairros.filter((b) => b.restaurante_id !== restauranteId).concat(novos);
    gravarDados(dados);
    return clonar(novos);
  },

  /* ----- Painel: resumo ----- */

  async resumoDoDia(restauranteId, dia = diaISO()) {
    const dados = lerDados();
    acharRestaurante(dados, restauranteId);
    const loja = lerPedidos();
    if (dia === diaISO() && garantirExemplos(dados, loja, restauranteId)) gravarPedidos(loja);

    const todos = pedidosDoDia(loja, restauranteId, dia);
    const validos = todos.filter((p) => p.status !== 'recusado' && p.status !== 'cancelado');
    const faturamento = validos.reduce((s, p) => s + p.total_centavos, 0);

    const produtos = new Map();
    const porModo = { entrega: { pedidos: 0, total_centavos: 0 }, retirada: { pedidos: 0, total_centavos: 0 }, mesa: { pedidos: 0, total_centavos: 0 } };
    const porPagamento = {};
    for (const p of validos) {
      porModo[p.modo].pedidos += 1;
      porModo[p.modo].total_centavos += p.total_centavos;
      porPagamento[p.pagamento] ??= { pedidos: 0, total_centavos: 0 };
      porPagamento[p.pagamento].pedidos += 1;
      porPagamento[p.pagamento].total_centavos += p.total_centavos;
      for (const i of p.itens) {
        const atual = produtos.get(i.nome_produto) || { nome: i.nome_produto, quantidade: 0, total_centavos: 0 };
        atual.quantidade += i.quantidade;
        atual.total_centavos += i.preco_unitario_centavos * i.quantidade;
        produtos.set(i.nome_produto, atual);
      }
    }

    return {
      dia,
      pedidos: validos.length,
      faturamento_centavos: faturamento,
      ticket_medio_centavos: validos.length ? Math.round(faturamento / validos.length) : 0,
      cancelados: todos.length - validos.length,
      top_produtos: [...produtos.values()].sort((a, b) => b.quantidade - a.quantidade || b.total_centavos - a.total_centavos).slice(0, 5),
      por_modo: porModo,
      por_pagamento: porPagamento,
    };
  },

  /* ----- Só na demonstração ----- */

  /** Apaga as alterações e os pedidos da demonstração e volta aos dados originais (mantém o login). */
  async restaurarDemonstracao() {
    limparStorage(PREFIXO, [CHAVES.sessao]);
    lerDados();
    avisar(CHAVES.dados);
    avisar(CHAVES.pedidos);
    return true;
  },

  /** Chama fn quando o cardápio ou as configurações mudarem (ex.: pelo painel em outra aba). */
  assinarCardapio(fn) {
    return ouvirMudancas(CHAVES.dados, fn);
  },
};

