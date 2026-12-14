// Acompanhamento do pedido (pedido.html?codigo=...).
// Mostra a linha do tempo e atualiza sozinho quando o restaurante muda o status.
// O código é um uuid impossível de adivinhar; a API não devolve endereço nem telefone.

import { api } from '../api/index.js';
import {
  esc, formatarMoeda, formatarHora, formatarNumeroPedido, textoStatus, textoPagamento,
  etapasDoModo, linkWhatsApp, aplicarCorDestaque, STATUS_FINAIS,
} from '../utils.js';
import { resumirOpcoes } from '../precos.js';
import { mensagemSobrePedido } from '../whatsapp.js';
import { icones } from '../cardapio/icones.js';

const raiz = document.getElementById('pedido');
const codigo = new URLSearchParams(location.search).get('codigo')?.trim() || '';

let atual = null;
let pararDeOuvir = null;

function mensagemDoStatus({ status, modo }) {
  const textos = {
    recebido: 'O restaurante recebeu seu pedido e já vai começar.',
    em_preparo: 'Seu pedido está sendo preparado.',
    saiu_entrega: 'Seu pedido saiu para entrega. Fique de olho!',
    pronto: modo === 'retirada' ? 'Seu pedido está pronto! Pode vir buscar.' : 'Seu pedido está pronto e já vai para a sua mesa.',
    concluido: { entrega: 'Pedido entregue. Bom apetite!', retirada: 'Pedido retirado. Bom apetite!', mesa: 'Pedido servido. Bom apetite!' }[modo],
    recusado: 'O restaurante não pôde aceitar seu pedido.',
    cancelado: 'Este pedido foi cancelado.',
  };
  return textos[status] || '';
}

function linkCardapio(resumo) {
  const params = new URLSearchParams({ r: resumo.restaurante.slug });
  if (resumo.modo === 'mesa' && resumo.mesa) params.set('mesa', resumo.mesa);
  return `index.html?${params}`;
}

function htmlLinhaDoTempo(resumo) {
  const etapas = etapasDoModo(resumo.modo);
  const posicao = etapas.indexOf(resumo.status);
  return `
    <ol class="linha-tempo" aria-label="Andamento do pedido">
      ${etapas.map((etapa, i) => {
        const estadoEtapa = i < posicao ? 'feita' : i === posicao ? 'atual' : 'futura';
        const rotulo = estadoEtapa === 'feita' ? ' (concluída)' : estadoEtapa === 'atual' ? ' (agora)' : '';
        return `
          <li class="etapa etapa-${estadoEtapa} status-${esc(etapa)}" ${estadoEtapa === 'atual' ? 'aria-current="step"' : ''}>
            <span class="etapa-marca" aria-hidden="true">${estadoEtapa === 'feita' || (estadoEtapa === 'atual' && etapa === 'concluido') ? icones.check : ''}</span>
            <span class="etapa-nome">${esc(textoStatus(etapa, resumo.modo))}<span class="sr-only">${rotulo}</span></span>
          </li>`;
      }).join('')}
    </ol>`;
}

function htmlResumo(resumo) {
  const itens = resumo.itens.map((i) => {
    const opcoes = resumirOpcoes(i.opcoes || []);
    return `
      <li class="resumo-item">
        <span class="resumo-qtd">${i.quantidade}x</span>
        <span class="resumo-item-texto"><strong>${esc(i.nome_produto)}</strong>
          ${opcoes ? `<span>${esc(opcoes)}</span>` : ''}
          ${i.observacao ? `<span>Obs.: ${esc(i.observacao)}</span>` : ''}</span>
        <span class="preco">${esc(formatarMoeda(i.preco_unitario_centavos * i.quantidade))}</span>
      </li>`;
  }).join('');

  let pagamento = textoPagamento(resumo.pagamento, resumo.modo);
  if (resumo.pagamento === 'dinheiro') {
    pagamento += resumo.troco_para_centavos ? ` · troco para ${formatarMoeda(resumo.troco_para_centavos)}` : ' · sem troco';
  }
  let onde = '';
  if (resumo.modo === 'entrega') onde = `Entrega em ${esc(resumo.bairro || '')}`;
  if (resumo.modo === 'retirada') onde = `Retirada${resumo.restaurante.endereco ? ` em ${esc(resumo.restaurante.endereco)}` : ''}`;
  if (resumo.modo === 'mesa') onde = `Mesa ${esc(resumo.mesa)}`;

  return `
    <section class="cartao pedido-bloco" aria-labelledby="titulo-resumo">
      <h2 id="titulo-resumo" class="pedido-bloco-titulo">Resumo do pedido</h2>
      <ul class="resumo-itens" role="list">${itens}</ul>
      <div class="pedido-valores">
        <div class="resumo-linha"><span>Subtotal</span><span class="preco">${esc(formatarMoeda(resumo.subtotal_centavos))}</span></div>
        ${resumo.modo === 'entrega' ? `<div class="resumo-linha"><span>Entrega</span><span class="preco">${esc(formatarMoeda(resumo.taxa_entrega_centavos))}</span></div>` : ''}
        <div class="resumo-linha resumo-total"><span>Total</span><span class="preco">${esc(formatarMoeda(resumo.total_centavos))}</span></div>
      </div>
      <dl class="pedido-detalhes">
        <div><dt>Como recebe</dt><dd>${onde}</dd></div>
        <div><dt>Pagamento</dt><dd>${esc(pagamento)}</dd></div>
        ${resumo.observacao ? `<div><dt>Observação</dt><dd>${esc(resumo.observacao)}</dd></div>` : ''}
      </dl>
    </section>`;
}

function renderizar(resumo, { mudouStatus = false } = {}) {
  const final = STATUS_FINAIS.includes(resumo.status);
  const problema = resumo.status === 'recusado' || resumo.status === 'cancelado';
  const whatsapp = linkWhatsApp(resumo.restaurante.whatsapp, mensagemSobrePedido(resumo));

  aplicarCorDestaque(resumo.restaurante.cor);
  document.title = `${textoStatus(resumo.status, resumo.modo)} · Pedido ${formatarNumeroPedido(resumo.numero)}`;

  raiz.innerHTML = `
    <header class="pedido-cabeca">
      <a class="btn btn-fantasma pedido-voltar" href="${esc(linkCardapio(resumo))}">${icones.voltar}<span>${esc(resumo.restaurante.nome)}</span></a>
    </header>

    <section class="cartao pedido-status ${mudouStatus ? 'acabou-de-mudar' : ''} ${problema ? 'pedido-problema' : ''}" aria-live="polite">
      <p class="pedido-numero-linha">Pedido <strong class="pedido-numero">${esc(formatarNumeroPedido(resumo.numero))}</strong>
        <span class="texto-suave">· feito às ${esc(formatarHora(resumo.criado_em))}</span></p>
      <span class="selo status-${esc(resumo.status)}">${esc(textoStatus(resumo.status, resumo.modo))}</span>
      <h1 class="pedido-mensagem">${esc(mensagemDoStatus(resumo))}</h1>
      ${problema && resumo.motivo_recusa ? `<p class="pedido-motivo"><strong>Motivo:</strong> ${esc(resumo.motivo_recusa)}</p>` : ''}
      ${!final ? `<p class="pedido-tempo">${icones.relogio}<span>Tempo estimado: <strong>${esc(resumo.tempo_estimado)}</strong></span></p>` : ''}
      ${problema ? '' : htmlLinhaDoTempo(resumo)}
      ${!final ? '<p class="pequeno texto-suave pedido-ao-vivo"><span class="ponto-ao-vivo" aria-hidden="true"></span>Esta página atualiza sozinha.</p>' : ''}
    </section>

    <div class="pedido-acoes">
      <a class="btn ${problema ? 'btn-primario' : 'btn-secundario'} btn-bloco btn-whatsapp" href="${esc(whatsapp)}" target="_blank" rel="noopener">
        ${icones.whatsapp}Falar com o restaurante</a>
      ${final ? `<a class="btn btn-fantasma btn-bloco" href="${esc(linkCardapio(resumo))}">Fazer um novo pedido</a>` : ''}
    </div>

    ${htmlResumo(resumo)}`;
}

function renderizarErro(titulo, texto) {
  document.title = 'Pedido não encontrado · Fluxen Pedidos';
  raiz.innerHTML = `
    <div class="erro">
      <div class="erro-icone">${icones.alerta}</div>
      <h1 class="erro-titulo">${esc(titulo)}</h1>
      <p class="texto-suave">${esc(texto)}</p>
      <div class="erro-acoes">
        <button type="button" class="btn btn-primario" data-tentar>Tentar de novo</button>
        <a class="btn btn-secundario" href="index.html">Ver o cardápio</a>
      </div>
    </div>`;
}

async function carregar() {
  if (!codigo) {
    renderizarErro('Pedido não encontrado', 'O link de acompanhamento está incompleto. Confira o link que você recebeu.');
    return;
  }
  try {
    const resumo = await api.acompanharPedido(codigo);
    const mudou = atual && atual.status !== resumo.status;
    atual = resumo;
    renderizar(resumo, { mudouStatus: mudou });
    if (!pararDeOuvir) {
      pararDeOuvir = api.assinarPedido(codigo, (novo) => {
        const mudouStatus = atual?.status !== novo.status;
        atual = novo;
        renderizar(novo, { mudouStatus });
      });
    }
  } catch (erro) {
    if (/não encontrado/i.test(erro.message)) {
      renderizarErro('Pedido não encontrado', 'Confira o link que você recebeu. Se o pedido for antigo, ele pode ter saído do histórico.');
    } else {
      console.error(erro);
      renderizarErro('Não foi possível carregar o pedido', 'Verifique sua internet e tente de novo.');
    }
  }
}

raiz.addEventListener('click', (e) => {
  if (e.target.closest('[data-tentar]')) carregar();
});

// Voltou para a aba (ex.: depois de abrir o WhatsApp): confere se mudou algo.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && atual) carregar();
});

carregar();
