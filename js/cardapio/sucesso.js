// Tela "Pedido enviado" e a faixa "Seu pedido está…" no topo do cardápio.

import {
  esc, formatarMoeda, formatarNumeroPedido, textoStatus, textoPagamento, linkWhatsApp,
} from '../utils.js';
import { icones } from './icones.js';

/** Endereço completo do acompanhamento (funciona na Vercel e no servidor local). */
export function linkAcompanhamento(codigo) {
  return new URL(`pedido.html?codigo=${encodeURIComponent(codigo)}`, location.href).href;
}

/** resumo: acompanharPedido(). mensagem: texto pronto para o WhatsApp. */
export function htmlSucesso({ resumo, restaurante, mensagem }) {
  const link = linkAcompanhamento(resumo.id);
  let destino;
  if (resumo.modo === 'mesa') destino = `Vamos levar até a <strong>mesa ${esc(resumo.mesa)}</strong>.`;
  else if (resumo.modo === 'retirada') destino = `Retire em: <strong>${esc(restaurante.endereco || restaurante.nome)}</strong>.`;
  else destino = `Entrega em <strong>${esc(resumo.bairro || '')}</strong>.`;

  let pagamento = textoPagamento(resumo.pagamento, resumo.modo);
  if (resumo.pagamento === 'dinheiro') {
    pagamento += resumo.troco_para_centavos ? ` · troco para ${formatarMoeda(resumo.troco_para_centavos)}` : ' · sem troco';
  }

  return `
    <div class="sucesso">
      <div class="sucesso-icone" aria-hidden="true">${icones.check}</div>
      <h1 class="sucesso-titulo" tabindex="-1">Pedido enviado!</h1>
      <p class="sucesso-numero">${esc(formatarNumeroPedido(resumo.numero))}</p>
      <span class="selo status-${esc(resumo.status)}">${esc(textoStatus(resumo.status, resumo.modo))}</span>

      <dl class="sucesso-info">
        <div><dt>Tempo estimado</dt><dd>${esc(resumo.tempo_estimado)}</dd></div>
        <div><dt>Total</dt><dd class="preco">${esc(formatarMoeda(resumo.total_centavos))}</dd></div>
        <div><dt>Pagamento</dt><dd>${esc(pagamento)}</dd></div>
      </dl>
      <p class="sucesso-destino">${destino}</p>

      <div class="sucesso-acoes">
        <a class="btn btn-primario btn-bloco" href="${esc(link)}">Acompanhar pedido</a>
        <a class="btn btn-secundario btn-bloco btn-whatsapp" href="${esc(linkWhatsApp(restaurante.whatsapp, mensagem))}"
          target="_blank" rel="noopener">${icones.whatsapp}Enviar pelo WhatsApp</a>
        <button type="button" class="btn btn-fantasma btn-bloco" data-voltar-cardapio>Voltar ao cardápio</button>
      </div>
      <p class="pequeno texto-suave sucesso-dica">O restaurante já recebeu seu pedido no painel. O WhatsApp é opcional, para ter o resumo na conversa.</p>
    </div>`;
}

/** Faixa no topo do cardápio enquanto o último pedido não terminou. */
export function htmlFaixaPedido(resumo) {
  return `
    <a class="faixa-pedido" href="${esc(linkAcompanhamento(resumo.id))}">
      <span class="faixa-pedido-ponto status-${esc(resumo.status)}" aria-hidden="true"></span>
      <span class="faixa-pedido-texto">Seu pedido <strong>${esc(formatarNumeroPedido(resumo.numero))}</strong> ·
        <strong>${esc(textoStatus(resumo.status, resumo.modo))}</strong></span>
      <span class="faixa-pedido-acao">Acompanhar ${icones.seta}</span>
    </a>`;
}
