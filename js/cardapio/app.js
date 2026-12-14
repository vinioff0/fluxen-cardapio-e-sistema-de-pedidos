// Tela do cardápio do cliente (index.html).
// Lê o endereço (?r=slug e ?mesa=N), carrega o restaurante pela API e monta
// topo + lista + detalhe do produto + sacola.

import { api, MODO_DEMO } from '../api/index.js';
import { CONFIG } from '../config.js';
import { aplicarCorDestaque, estaAberto, esc, STATUS_FINAIS } from '../utils.js';
import { criarSacola, lerUltimoPedido, guardarUltimoPedido, esquecerUltimoPedido } from '../estado.js';
import { mensagemDoPedido } from '../whatsapp.js';
import { criarCheckout } from './checkout.js';
import { htmlSucesso, htmlFaixaPedido, linkAcompanhamento } from './sucesso.js';
import { htmlFaixaDemo, htmlTopo } from './topo.js';
import { criarLista } from './lista.js';
import { criarDetalheProduto } from './produto.js';
import { criarSacolaNaTela } from './carrinho.js';
import { algumaFolhaAberta } from './folha.js';
import { icones } from './icones.js';

const el = {
  faixa: document.getElementById('faixa'),
  layout: document.getElementById('layout'),
  topo: document.getElementById('topo'),
  lista: document.getElementById('lista'),
  carregando: document.getElementById('carregando'),
  erro: document.getElementById('erro'),
  aviso: document.getElementById('aviso'),
  barraSacola: document.getElementById('barra-sacola'),
  sacolaLateral: document.getElementById('sacola-lateral'),
  folhaProduto: document.getElementById('folha-produto'),
  folhaSacola: document.getElementById('folha-sacola'),
  telaCheckout: document.getElementById('tela-checkout'),
  telaSucesso: document.getElementById('tela-sucesso'),
  faixaPedido: document.getElementById('faixa-pedido'),
  temaCor: document.querySelector('meta[name="theme-color"]'),
};

const estado = {
  slug: null,
  mesa: null,
  dados: null,           // { restaurante, bairros, categorias, produtos }
  restaurantes: [],
  lista: null,
  tela: 'cardapio',       // 'cardapio' | 'checkout' | 'sucesso'
  pedidoEnviado: null,    // { resumo, mensagem } para a tela de sucesso
  pararFaixaPedido: null,
};

const sacola = criarSacola();

/* ---------- Endereço ---------- */

function lerEndereco() {
  const params = new URLSearchParams(location.search);
  const slug = (params.get('r') || CONFIG.RESTAURANTE_PADRAO).trim().toLowerCase();
  const mesa = Number(params.get('mesa'));
  return { slug, mesa: Number.isInteger(mesa) && mesa >= 1 && mesa <= 999 ? mesa : null };
}

/* ---------- Aviso rápido (toast) ---------- */

let temporizadorAviso;
function mostrarAviso(texto) {
  // Como "popover", o aviso fica por cima até das folhas abertas.
  try {
    if (el.aviso.matches(':popover-open')) el.aviso.hidePopover();
    el.aviso.showPopover();
  } catch { /* navegador sem popover: o aviso aparece normalmente */ }
  el.aviso.textContent = texto;
  requestAnimationFrame(() => el.aviso.classList.add('visivel'));
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => el.aviso.classList.remove('visivel'), 3200);
}

/* ---------- Estados da tela ---------- */

function mostrarCarregando(sim) {
  el.carregando.hidden = !sim;
  el.topo.hidden = sim;
  el.lista.hidden = sim;
}

function mostrarErro({ titulo, texto, acoes }) {
  mostrarCarregando(false);
  mostrarTela('cardapio');
  el.faixaPedido.innerHTML = '';
  el.topo.hidden = true;
  el.lista.hidden = true;
  el.layout.classList.remove('com-sacola');
  el.barraSacola.hidden = true;
  el.erro.hidden = false;
  el.erro.innerHTML = `
    <div class="erro-icone">${icones.alerta}</div>
    <h1 class="erro-titulo">${esc(titulo)}</h1>
    <p class="texto-suave">${esc(texto)}</p>
    <div class="erro-acoes">${acoes}</div>`;
}

/* ---------- Sacola e detalhe do produto ---------- */

const situacaoAtual = () => (estado.dados ? estaAberto(estado.dados.restaurante) : { aberto: false, proximaAbertura: null });

const sacolaNaTela = criarSacolaNaTela({
  sacola,
  barra: el.barraSacola,
  lateral: el.sacolaLateral,
  dialog: el.folhaSacola,
  contexto: () => estado.dados && { restaurante: estado.dados.restaurante, mesa: estado.mesa, situacao: situacaoAtual() },
  aoFinalizar: () => irParaCheckout(),
  aoAvisar: mostrarAviso,
});

const detalhe = criarDetalheProduto(el.folhaProduto, {
  situacao: situacaoAtual,
  aoAvisar: mostrarAviso,
  aoAdicionar(produto, opcoesIds, observacao, quantidade) {
    const resultado = sacola.adicionar(produto, opcoesIds, observacao, quantidade);
    if (resultado.ok) {
      sacolaNaTela.pular();
      mostrarAviso(`${quantidade > 1 ? `${quantidade}x ` : ''}${produto.nome} na sacola.`);
    }
    return resultado;
  },
});

/* ---------- Telas: cardápio, checkout e pedido enviado ---------- */

const checkout = criarCheckout(el.telaCheckout, {
  contexto: () => ({
    restaurante: estado.dados.restaurante,
    bairros: estado.dados.bairros,
    mesa: estado.mesa,
    situacao: situacaoAtual(),
  }),
  sacola,
  aoVoltar: voltarAoCardapio,
  aoEnviar: enviarPedido,
});

/** Mostra uma das telas. O histórico do navegador já foi ajustado por quem chamou. */
function mostrarTela(tela) {
  if (tela === 'checkout' && !sacola.linhas().length) tela = 'cardapio';
  if (tela === 'sucesso' && !estado.pedidoEnviado) tela = 'cardapio';
  const mudou = tela !== estado.tela;
  estado.tela = tela;

  el.layout.hidden = tela !== 'cardapio';
  el.telaCheckout.hidden = tela !== 'checkout';
  el.telaSucesso.hidden = tela !== 'sucesso';
  document.body.dataset.tela = tela;
  // A barra da sacola só aparece no cardápio.
  if (tela === 'cardapio') sacolaNaTela.renderizar();
  else { el.barraSacola.hidden = true; document.body.classList.remove('com-barra-sacola'); }

  if (tela === 'checkout' && mudou) checkout.abrir();
  if (tela === 'sucesso') {
    const { resumo, mensagem } = estado.pedidoEnviado;
    el.telaSucesso.innerHTML = htmlSucesso({ resumo, restaurante: estado.dados.restaurante, mensagem });
    el.telaSucesso.querySelector('.sucesso-titulo').focus({ preventScroll: true });
  }
  if (mudou) window.scrollTo({ top: 0 });
}

function irParaCheckout() {
  if (!sacola.linhas().length) return;
  // A folha da sacola tem sua entrada no histórico: o checkout ocupa o lugar dela.
  if (sacolaNaTela.fecharFolhaSemHistorico() && history.state?.folha) history.replaceState({ tela: 'checkout' }, '');
  else history.pushState({ tela: 'checkout' }, '');
  mostrarTela('checkout');
}

function voltarAoCardapio() {
  if (history.state?.tela === 'checkout') history.back();
  else {
    history.replaceState(null, '');
    mostrarTela('cardapio');
  }
}

async function enviarPedido(entrada) {
  const { restaurante } = estado.dados;
  const criado = await api.criarPedido(entrada);
  let resumo;
  try {
    resumo = await api.acompanharPedido(criado.id);
  } catch {
    // Sem o resumo do servidor: monta o mínimo com o que o criarPedido devolveu.
    resumo = {
      id: criado.id, numero: criado.numero, status: 'recebido', modo: entrada.modo, mesa: entrada.mesa,
      total_centavos: criado.total_centavos, tempo_estimado: criado.tempo_estimado, itens: [],
      pagamento: entrada.pagamento, troco_para_centavos: entrada.troco_para_centavos, cliente_nome: entrada.cliente_nome,
    };
  }
  const bairro = entrada.endereco ? estado.dados.bairros.find((b) => b.id === entrada.endereco.bairro_id)?.nome : null;
  const mensagem = mensagemDoPedido({
    resumo,
    restauranteNome: restaurante.nome,
    cliente: {
      nome: entrada.cliente_nome,
      telefone: entrada.cliente_telefone,
      endereco: entrada.endereco ? { ...entrada.endereco, bairro } : null,
    },
    linkAcompanhamento: linkAcompanhamento(criado.id),
  });

  guardarUltimoPedido(restaurante.id, { id: criado.id, numero: criado.numero });
  estado.pedidoEnviado = { resumo, mensagem };
  // O sucesso substitui o checkout no histórico: Voltar leva ao cardápio.
  history.replaceState({ tela: 'sucesso' }, '');
  mostrarTela('sucesso');
  // Esvazia só depois de sair do checkout (senão "sacola vazia no checkout" voltaria ao cardápio).
  sacola.limpar();
  acompanharUltimoPedido();
  return criado;
}

/* ---------- Faixa "Seu pedido está…" ---------- */

async function acompanharUltimoPedido() {
  estado.pararFaixaPedido?.();
  estado.pararFaixaPedido = null;
  el.faixaPedido.innerHTML = '';
  if (!estado.dados) return;
  const rid = estado.dados.restaurante.id;
  const ultimo = lerUltimoPedido(rid);
  if (!ultimo?.id) return;

  const mostrar = (resumo) => {
    if (STATUS_FINAIS.includes(resumo.status)) {
      el.faixaPedido.innerHTML = '';
      esquecerUltimoPedido(rid);
      estado.pararFaixaPedido?.();
      return;
    }
    el.faixaPedido.innerHTML = htmlFaixaPedido(resumo);
  };
  try {
    mostrar(await api.acompanharPedido(ultimo.id));
    if (lerUltimoPedido(rid)) estado.pararFaixaPedido = api.assinarPedido(ultimo.id, mostrar);
  } catch {
    esquecerUltimoPedido(rid); // pedido apagado (ex.: restaurar demonstração)
  }
}

/** Avisa o cliente se a sacola salva mudou por causa do cardápio atual. */
function avisarAjustesDaSacola({ removidos, precosMudaram }) {
  if (removidos.length) {
    const nomes = [...new Set(removidos)].join(', ');
    mostrarAviso(removidos.length === 1
      ? `${nomes} saiu da sacola porque esgotou ou mudou.`
      : `${removidos.length} itens saíram da sacola porque esgotaram ou mudaram: ${nomes}.`);
  } else if (precosMudaram) {
    mostrarAviso('Os preços da sua sacola foram atualizados.');
  }
}

/* ---------- Desenho ---------- */

function renderizarFaixa() {
  el.faixa.innerHTML = MODO_DEMO && estado.restaurantes.length
    ? htmlFaixaDemo(estado.restaurantes, estado.slug)
    : '';
}

function renderizarTopo() {
  const { restaurante, bairros } = estado.dados;
  el.topo.innerHTML = htmlTopo({
    restaurante,
    bairros,
    mesa: estado.mesa,
    situacao: estaAberto(restaurante),
  });
}

function renderizarTudo() {
  const { restaurante } = estado.dados;
  aplicarCorDestaque(restaurante.cor);
  el.temaCor?.setAttribute('content', restaurante.cor);
  document.title = `${restaurante.nome} · Cardápio`;
  el.layout.classList.add('com-sacola');
  renderizarFaixa();
  renderizarTopo();
  if (!estado.lista) estado.lista = criarLista(el.lista, { onAbrirProduto: abrirProduto });
  estado.lista.renderizar(estado.dados);
  sacolaNaTela.renderizar();
}

/* ---------- Ações ---------- */

function abrirProduto(produto) {
  const categoria = estado.dados.categorias.find((c) => c.id === produto.categoria_id);
  detalhe.abrir(produto, categoria?.icone);
}

async function carregar({ slug, mesa }, { primeiraVez = false } = {}) {
  estado.slug = slug;
  el.erro.hidden = true;
  if (primeiraVez) mostrarCarregando(true);

  try {
    if (!estado.restaurantes.length) {
      estado.restaurantes = MODO_DEMO ? await api.listarRestaurantes() : [];
    }
    const dados = await api.carregarRestaurante(slug);
    estado.dados = dados;
    // ?mesa=N só vale se o restaurante aceita pedido na mesa (decisão 7).
    estado.mesa = mesa && dados.restaurante.aceita_mesa ? mesa : null;
    mostrarCarregando(false);
    const ajustes = sacola.abrir(dados.restaurante.id, dados);
    renderizarTudo();
    avisarAjustesDaSacola(ajustes);
    // Recarregou a página no checkout: volta para ele. Sucesso não sobrevive a recarregar.
    const telaPedida = primeiraVez && history.state?.tela === 'checkout' ? 'checkout' : 'cardapio';
    if (telaPedida === 'cardapio' && history.state?.tela) history.replaceState(null, '');
    mostrarTela(telaPedida);
    acompanharUltimoPedido();
  } catch (erro) {
    estado.dados = null;
    renderizarFaixa();
    const naoEncontrado = /não encontrado/i.test(erro.message);
    if (!naoEncontrado) console.error(erro);
    if (naoEncontrado) {
      const links = estado.restaurantes.map((r) =>
        `<a class="btn btn-secundario" href="?r=${encodeURIComponent(r.slug)}" data-trocar="${esc(r.slug)}">${esc(r.nome)}</a>`).join('');
      mostrarErro({
        titulo: 'Restaurante não encontrado',
        texto: 'Confira o link que você recebeu.' + (links ? ' Ou escolha um dos exemplos:' : ''),
        acoes: links,
      });
    } else {
      mostrarErro({
        titulo: 'Não foi possível abrir o cardápio',
        texto: 'Verifique sua internet e tente de novo. Sua sacola continua salva.',
        acoes: '<button type="button" class="btn btn-primario" data-tentar-de-novo>Tentar de novo</button>',
      });
    }
  }
}

function trocarRestaurante(slug) {
  if (slug === estado.slug && estado.dados) return;
  history.pushState(null, '', `?r=${encodeURIComponent(slug)}`);
  window.scrollTo({ top: 0 });
  carregar({ slug, mesa: null });
}

/* ---------- Eventos ---------- */

document.addEventListener('click', (e) => {
  const trocar = e.target.closest('[data-trocar]');
  if (trocar) {
    e.preventDefault();
    trocarRestaurante(trocar.dataset.trocar);
    return;
  }
  if (e.target.closest('[data-tentar-de-novo]')) carregar(lerEndereco(), { primeiraVez: true });
});

// Voltar/avançar do navegador: só recarrega se o restaurante do endereço mudou
// (o Voltar que fecha uma folha não muda o endereço).
window.addEventListener('popstate', () => {
  const endereco = lerEndereco();
  if (endereco.slug !== estado.slug && !algumaFolhaAberta()) {
    window.scrollTo({ top: 0 });
    carregar(endereco);
    return;
  }
  // Mesmo restaurante: o Voltar troca de tela (checkout -> cardápio) ou fecha uma folha.
  const tela = history.state?.tela || 'cardapio';
  if (tela !== estado.tela && estado.dados) mostrarTela(tela === 'sucesso' ? 'cardapio' : tela);
});

// Mudanças feitas no painel (esgotado, preço, aberto/fechado) aparecem sem recarregar.
api.assinarCardapio?.(async () => {
  if (!estado.slug || !estado.dados) return;
  try {
    estado.dados = await api.carregarRestaurante(estado.slug);
    const ajustes = sacola.sincronizar(estado.dados);
    renderizarTudo();
    detalhe.atualizarSeAberta(estado.dados.produtos);
    checkout.atualizar();
    avisarAjustesDaSacola(ajustes);
  } catch (erro) {
    console.error(erro);
  }
});

// Sacola mudada em outra aba do mesmo restaurante.
window.addEventListener('storage', (e) => {
  if (e.key && e.key === sacola.chaveStorage) sacola.recarregarDoNavegador();
});

// O selo Aberto/Fechado (e os botões de pedido) são recalculados a cada minuto.
setInterval(() => {
  if (!estado.dados) return;
  renderizarTopo();
  if (estado.tela === 'cardapio') sacolaNaTela.renderizar();
  if (estado.tela === 'checkout') checkout.atualizar();
}, 60_000);

// Sacola mudou com o checkout aberto (ex.: outra aba): atualiza o resumo; vazia, volta ao cardápio.
sacola.assinar(() => {
  if (estado.tela !== 'checkout') return;
  if (!sacola.linhas().length) voltarAoCardapio();
  else checkout.atualizar();
});

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-voltar-cardapio]')) {
    history.replaceState(null, '');
    mostrarTela('cardapio');
  }
});

// Na demonstração, deixa a API acessível no console para testes (F12).
if (MODO_DEMO) Object.assign(window, { api, sacola });

carregar(lerEndereco(), { primeiraVez: true });
