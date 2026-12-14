// Lista do cardápio: busca, barra de categorias fixa (acompanha a rolagem),
// Destaques e cards de produto (com "a partir de" e esgotados).

import { esc, formatarMoeda } from '../utils.js';
import { precoAPartirDe } from '../precos.js';
import { iconeCategoria, icones } from './icones.js';

const semMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Minúsculas e sem acento, para a busca achar "acai" em "Açaí". */
const normalizar = (texto) => String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function htmlPreco(produto) {
  const { centavos, variavel } = precoAPartirDe(produto);
  return `${variavel ? '<span class="produto-a-partir">a partir de</span> ' : ''}${esc(formatarMoeda(centavos))}`;
}

function htmlFoto(produto, icone, classe) {
  if (produto.foto_url) {
    return `<span class="${classe}"><img src="${esc(produto.foto_url)}" alt="" loading="lazy" decoding="async"
      onerror="this.remove()"></span>`;
  }
  return `<span class="${classe}">${iconeCategoria(icone)}</span>`;
}

function htmlCard(produto, icone) {
  const esgotado = Boolean(produto.esgotado);
  return `
    <li class="produto-item" data-busca="${esc(normalizar(`${produto.nome} ${produto.descricao}`))}">
      <button type="button" class="produto${esgotado ? ' produto-esgotado' : ''}" data-produto="${esc(produto.id)}"
        ${esgotado ? 'disabled' : ''}>
        <span class="produto-texto">
          <span class="produto-nome">${esc(produto.nome)}</span>
          ${produto.descricao ? `<span class="produto-descricao">${esc(produto.descricao)}</span>` : ''}
          <span class="produto-preco preco">${htmlPreco(produto)}</span>
        </span>
        ${htmlFoto(produto, icone, 'produto-foto')}
        ${esgotado ? '<span class="etiqueta-esgotado">Esgotado</span>' : ''}
      </button>
    </li>`;
}

function htmlDestaque(produto, icone) {
  return `
    <li>
      <button type="button" class="destaque" data-produto="${esc(produto.id)}">
        ${htmlFoto(produto, icone, 'destaque-foto')}
        <span class="destaque-texto">
          <span class="destaque-nome">${esc(produto.nome)}</span>
          <span class="destaque-preco preco">${htmlPreco(produto)}</span>
        </span>
      </button>
    </li>`;
}

/**
 * Monta a lista dentro de `raiz` e devolve { renderizar(dados), destruir() }.
 * onAbrirProduto(produto) é chamado no clique de um produto disponível.
 */
export function criarLista(raiz, { onAbrirProduto }) {
  raiz.innerHTML = `
    <div class="busca">
      ${icones.busca}
      <input id="busca" class="busca-input" type="search" inputmode="search" autocomplete="off"
        placeholder="Buscar no cardápio" aria-label="Buscar no cardápio" maxlength="60">
      <button type="button" class="busca-limpar" aria-label="Limpar busca" hidden>${icones.fechar}</button>
    </div>
    <div class="sentinela-categorias" aria-hidden="true"></div>
    <nav class="categorias" aria-label="Categorias do cardápio">
      <div class="categorias-trilho"></div>
    </nav>
    <section class="destaques" aria-labelledby="titulo-destaques" hidden>
      <h2 id="titulo-destaques" class="secao-titulo">${icones.estrela}Destaques</h2>
      <ul class="destaques-trilho" role="list"></ul>
    </section>
    <div class="secoes"></div>
    <div class="busca-vazia" hidden>
      <p class="busca-vazia-titulo">Nenhum produto encontrado</p>
      <p class="texto-suave">Tente outra palavra ou veja o cardápio completo.</p>
      <button type="button" class="btn btn-secundario" data-limpar-busca>Limpar busca</button>
    </div>
    <p class="sr-only" role="status" aria-live="polite" data-resultado-busca></p>`;

  const el = {
    input: raiz.querySelector('.busca-input'),
    limpar: raiz.querySelector('.busca-limpar'),
    nav: raiz.querySelector('.categorias'),
    trilho: raiz.querySelector('.categorias-trilho'),
    sentinela: raiz.querySelector('.sentinela-categorias'),
    destaques: raiz.querySelector('.destaques'),
    destaquesTrilho: raiz.querySelector('.destaques-trilho'),
    secoes: raiz.querySelector('.secoes'),
    vazio: raiz.querySelector('.busca-vazia'),
    resultado: raiz.querySelector('[data-resultado-busca]'),
  };

  let produtosPorId = new Map();
  let categoriaAtiva = null;
  let ultimaClicada = null;
  let travadoAte = 0; // durante a rolagem do clique, o destaque automático espera
  let quadroPendente = false;

  /* ----- Renderização ----- */

  function renderizar({ categorias, produtos }) {
    produtosPorId = new Map(produtos.map((p) => [p.id, p]));
    const iconePorCategoria = new Map(categorias.map((c) => [c.id, c.icone]));
    const comProdutos = categorias.filter((c) => produtos.some((p) => p.categoria_id === c.id));

    el.trilho.innerHTML = comProdutos.map((c) => `
      <button type="button" class="pilula categoria-pilula" data-categoria="${esc(c.id)}">${esc(c.nome)}</button>`).join('');

    el.secoes.innerHTML = comProdutos.map((c) => `
      <section class="secao" id="cat-${esc(c.id)}" data-categoria="${esc(c.id)}" aria-labelledby="titulo-${esc(c.id)}">
        <h2 id="titulo-${esc(c.id)}" class="secao-titulo">${iconeCategoria(c.icone)}${esc(c.nome)}</h2>
        <ul class="produtos" role="list">
          ${produtos.filter((p) => p.categoria_id === c.id).map((p) => htmlCard(p, c.icone)).join('')}
        </ul>
      </section>`).join('');

    const destaques = produtos.filter((p) => p.destaque && !p.esgotado);
    el.destaquesTrilho.innerHTML = destaques.map((p) => htmlDestaque(p, iconePorCategoria.get(p.categoria_id))).join('');
    el.destaques.dataset.temItens = destaques.length ? 'sim' : 'nao';

    aplicarBusca({ anunciar: false });
    if (!categoriaAtiva || !el.trilho.querySelector(`[data-categoria="${CSS.escape(categoriaAtiva)}"]`)) {
      categoriaAtiva = null;
    }
    atualizarCategoriaAtiva();
  }

  /* ----- Busca ----- */

  function aplicarBusca({ anunciar = true } = {}) {
    const termos = normalizar(el.input.value).split(/\s+/).filter(Boolean);
    const buscando = termos.length > 0;
    let total = 0;

    el.secoes.querySelectorAll('.secao').forEach((secao) => {
      let visiveis = 0;
      secao.querySelectorAll('.produto-item').forEach((item) => {
        const combina = !buscando || termos.every((t) => item.dataset.busca.includes(t));
        item.hidden = !combina;
        if (combina) visiveis++;
      });
      secao.hidden = visiveis === 0;
      const pilula = el.trilho.querySelector(`[data-categoria="${CSS.escape(secao.dataset.categoria)}"]`);
      if (pilula) pilula.hidden = visiveis === 0;
      total += visiveis;
    });

    el.destaques.hidden = buscando || el.destaques.dataset.temItens !== 'sim';
    el.vazio.hidden = total > 0;
    el.nav.hidden = total === 0;
    el.limpar.hidden = !buscando;
    if (anunciar) {
      el.resultado.textContent = buscando
        ? `${total} ${total === 1 ? 'produto encontrado' : 'produtos encontrados'}`
        : '';
    }
    atualizarCategoriaAtiva();
  }

  function limparBusca() {
    el.input.value = '';
    aplicarBusca();
    el.input.focus();
  }

  /* ----- Categoria ativa (acompanha a rolagem) ----- */

  const alturaFixa = () => el.nav.getBoundingClientRect().height + 8;

  function secaoVisivelNoTopo() {
    const secoes = [...el.secoes.querySelectorAll('.secao:not([hidden])')];
    if (!secoes.length) return null;
    const fimDaPagina = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    if (fimDaPagina) {
      // No fim da página, mantém a categoria clicada se ela está na tela (as últimas seções podem ser curtas).
      const clicada = secoes.find((s) => s.dataset.categoria === ultimaClicada);
      if (clicada && clicada.getBoundingClientRect().top < window.innerHeight) return clicada;
      return secoes[secoes.length - 1];
    }
    const limite = alturaFixa() + 24;
    let atual = secoes[0];
    for (const secao of secoes) {
      if (secao.getBoundingClientRect().top <= limite) atual = secao;
      else break;
    }
    return atual;
  }

  function marcarCategoria(id, { rolarTrilho = true } = {}) {
    if (id === categoriaAtiva && el.trilho.querySelector('.ativa')) return;
    categoriaAtiva = id;
    el.trilho.querySelectorAll('.categoria-pilula').forEach((p) => {
      const ativa = p.dataset.categoria === id;
      p.classList.toggle('ativa', ativa);
      if (ativa) p.setAttribute('aria-current', 'true');
      else p.removeAttribute('aria-current');
      if (ativa && rolarTrilho) {
        const esquerda = p.offsetLeft - (el.trilho.clientWidth - p.offsetWidth) / 2;
        el.trilho.scrollTo({ left: Math.max(0, esquerda), behavior: semMovimento() ? 'auto' : 'smooth' });
      }
    });
  }

  function atualizarCategoriaAtiva() {
    if (Date.now() < travadoAte) return;
    const secao = secaoVisivelNoTopo();
    if (secao) marcarCategoria(secao.dataset.categoria);
  }

  function aoRolar() {
    if (quadroPendente) return;
    quadroPendente = true;
    requestAnimationFrame(() => {
      quadroPendente = false;
      atualizarCategoriaAtiva();
    });
  }

  function irParaCategoria(id) {
    const secao = el.secoes.querySelector(`.secao[data-categoria="${CSS.escape(id)}"]`);
    if (!secao) return;
    const topo = secao.getBoundingClientRect().top + window.scrollY - alturaFixa();
    const suave = !semMovimento();
    ultimaClicada = id;
    marcarCategoria(id);
    travadoAte = Date.now() + (suave ? 900 : 100);
    window.scrollTo({ top: Math.max(0, topo), behavior: suave ? 'smooth' : 'auto' });
    // Move o foco para o título da seção, para quem navega pelo teclado.
    const titulo = secao.querySelector('.secao-titulo');
    titulo.setAttribute('tabindex', '-1');
    titulo.focus({ preventScroll: true });
  }

  function aoTerminarRolagem() {
    if (travadoAte && Date.now() < travadoAte) {
      travadoAte = 0;
      atualizarCategoriaAtiva();
    }
  }

  /* ----- Barra presa no topo: sombra quando está "grudada" ----- */

  const observador = new IntersectionObserver(([entrada]) => {
    el.nav.classList.toggle('presa', !entrada.isIntersecting);
  });
  observador.observe(el.sentinela);

  /* ----- Eventos ----- */

  el.input.addEventListener('input', () => aplicarBusca());
  el.input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && el.input.value) { e.preventDefault(); limparBusca(); }
  });
  el.limpar.addEventListener('click', limparBusca);
  raiz.querySelector('[data-limpar-busca]').addEventListener('click', limparBusca);

  el.trilho.addEventListener('click', (e) => {
    const pilula = e.target.closest('[data-categoria]');
    if (pilula) irParaCategoria(pilula.dataset.categoria);
  });

  raiz.addEventListener('click', (e) => {
    const botao = e.target.closest('button[data-produto]');
    if (!botao || botao.disabled) return;
    const produto = produtosPorId.get(botao.dataset.produto);
    if (produto && !produto.esgotado) onAbrirProduto?.(produto, botao);
  });

  window.addEventListener('scroll', aoRolar, { passive: true });
  window.addEventListener('scrollend', aoTerminarRolagem);
  window.addEventListener('resize', aoRolar);

  return {
    renderizar,
    destruir() {
      observador.disconnect();
      window.removeEventListener('scroll', aoRolar);
      window.removeEventListener('scrollend', aoTerminarRolagem);
      window.removeEventListener('resize', aoRolar);
      raiz.innerHTML = '';
    },
  };
}
