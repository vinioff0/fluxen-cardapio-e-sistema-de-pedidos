// Topo do cardápio: faixa de demonstração (troca de restaurante), capa, logo,
// nome, selo Aberto/Fechado, linha de informações, selo da mesa e aviso de fechado.

import { CONFIG } from '../config.js';
import { esc, formatarMoeda, textoTempoEstimado, horarioDeHoje } from '../utils.js';
import { icones } from './icones.js';

const ROTULO_DEMO = { hamburgueria: 'Hamburgueria', pizzaria: 'Pizzaria', acai: 'Açaí' };

/** Faixa "Modo demonstração" com os botões de troca de restaurante. */
export function htmlFaixaDemo(restaurantes, slugAtual) {
  const botoes = restaurantes.map((r) => `
    <button type="button" class="pilula faixa-demo-opcao" data-trocar="${esc(r.slug)}"
      aria-pressed="${r.slug === slugAtual}">${esc(ROTULO_DEMO[r.slug] || r.segmento || r.nome)}</button>`).join('');
  const cta = CONFIG.FLUXEN_LINK
    ? `<a class="faixa-demo-cta" href="${esc(CONFIG.FLUXEN_LINK)}" target="_blank" rel="noopener">${esc(CONFIG.FLUXEN_TEXTO_CTA)}</a>`
    : '';
  return `
    <div class="faixa-demo faixa-demo-cardapio">
      <span class="faixa-demo-texto"><strong>Modo demonstração</strong> · veja outros exemplos:</span>
      <div class="faixa-demo-opcoes" role="group" aria-label="Trocar restaurante de exemplo">${botoes}</div>
      ${cta}
    </div>`;
}

function textoSelo(situacao) {
  if (situacao.aberto) return 'Aberto agora';
  if (situacao.proximaAbertura) return `Fechado · abre ${situacao.proximaAbertura}`;
  return 'Fechado no momento';
}

function textoAvisoFechado(situacao) {
  if (situacao.proximaAbertura) return `Estamos fechados agora. Abrimos ${situacao.proximaAbertura}. Você pode olhar o cardápio à vontade.`;
  return 'O restaurante não está recebendo pedidos agora. Você pode olhar o cardápio à vontade.';
}

function itensInfo(restaurante, bairros, mesa) {
  const itens = [];
  if (mesa) {
    itens.push([icones.mesa, `Pedido na mesa · ${esc(textoTempoEstimado(restaurante, 'mesa'))}`]);
    return itens;
  }
  if (restaurante.aceita_entrega) {
    itens.push([icones.relogio, `${esc(textoTempoEstimado(restaurante, 'entrega'))}`]);
    const taxas = bairros.map((b) => b.taxa_centavos).filter((t) => Number.isFinite(t));
    if (taxas.length) itens.push([icones.moto, `Entrega a partir de ${esc(formatarMoeda(Math.min(...taxas)))}`]);
  } else if (restaurante.aceita_retirada) {
    itens.push([icones.relogio, `Retirada em ${esc(textoTempoEstimado(restaurante, 'retirada'))}`]);
  }
  if (restaurante.pedido_minimo_centavos > 0 && restaurante.aceita_entrega) {
    itens.push([icones.sacola, `Mínimo ${esc(formatarMoeda(restaurante.pedido_minimo_centavos))} na entrega`]);
  }
  return itens;
}

/** Topo do restaurante. situacao = resultado de estaAberto(). */
export function htmlTopo({ restaurante, bairros, mesa, situacao }) {
  const logo = restaurante.logo_url
    ? `<img src="${esc(restaurante.logo_url)}" alt="" width="72" height="72">`
    : esc((restaurante.nome || '?').trim().charAt(0).toUpperCase());
  const capa = restaurante.capa_url
    ? `<img class="topo-capa-img" src="${esc(restaurante.capa_url)}" alt="" loading="eager">`
    : '';
  const info = itensInfo(restaurante, bairros, mesa)
    .map(([icone, texto]) => `<li>${icone}<span>${texto}</span></li>`).join('');
  const hoje = horarioDeHoje(restaurante);

  return `
    <header class="topo">
      <div class="topo-capa">${capa}</div>
      <div class="topo-corpo">
        <div class="topo-logo" aria-hidden="true">${logo}</div>
        <div class="topo-titulos">
          <h1 class="topo-nome">${esc(restaurante.nome)}</h1>
          <p class="topo-segmento">${esc(restaurante.segmento || '')}${hoje ? ` · Hoje ${esc(hoje)}` : ''}</p>
        </div>
        <div class="topo-selos">
          <span class="selo ${situacao.aberto ? 'selo-aberto' : 'selo-fechado'}">${esc(textoSelo(situacao))}</span>
          ${mesa ? `<span class="selo selo-mesa selo-sem-ponto">${icones.mesa}Mesa ${esc(mesa)}</span>` : ''}
        </div>
        ${info ? `<ul class="topo-info">${info}</ul>` : ''}
      </div>
    </header>
    ${situacao.aberto ? '' : `
      <div class="aviso-fechado" role="status">
        ${icones.alerta}<p>${esc(textoAvisoFechado(situacao))}</p>
      </div>`}`;
}
