// Sacola na tela: barra no rodapé (celular), folha que sobe de baixo (celular)
// e coluna fixa à direita (computador, a partir de 900px).

import { esc, formatarMoeda } from '../utils.js';
import { LIMITES_SACOLA } from '../estado.js';
import { criarFolha } from './folha.js';
import { icones } from './icones.js';

const telaGrande = window.matchMedia('(min-width: 900px)');

function textoItens(qtd) {
  return `${qtd} ${qtd === 1 ? 'item' : 'itens'}`;
}

function htmlItem(linha) {
  const noMinimo = linha.quantidade <= 1;
  return `
    <li class="sacola-item">
      <div class="sacola-item-texto">
        <p class="sacola-item-nome">${esc(linha.nome)}</p>
        ${linha.resumo ? `<p class="sacola-item-opcoes">${esc(linha.resumo)}</p>` : ''}
        ${linha.observacao ? `<p class="sacola-item-obs">Obs.: ${esc(linha.observacao)}</p>` : ''}
        <p class="sacola-item-preco preco">${esc(formatarMoeda(linha.total_centavos))}</p>
      </div>
      <div class="contador contador-pequeno" role="group" aria-label="Quantidade de ${esc(linha.nome)}">
        <button type="button" class="contador-botao${noMinimo ? ' contador-remover' : ''}" data-acao="${noMinimo ? 'remover' : 'menos'}"
          data-item="${esc(linha.id)}" aria-label="${noMinimo ? 'Remover' : 'Diminuir'} ${esc(linha.nome)}">${noMinimo ? icones.lixeira : icones.menos}</button>
        <span class="contador-valor">${linha.quantidade}</span>
        <button type="button" class="contador-botao" data-acao="mais" data-item="${esc(linha.id)}"
          aria-label="Aumentar ${esc(linha.nome)}" ${linha.quantidade >= LIMITES_SACOLA.quantidade ? 'disabled' : ''}>${icones.mais}</button>
      </div>
    </li>`;
}

function htmlVazia() {
  return `
    <div class="sacola-vazia">
      ${icones.sacola}
      <p class="sacola-vazia-titulo">Sua sacola está vazia</p>
      <p class="texto-suave">Escolha um produto do cardápio para começar.</p>
    </div>`;
}

function htmlResumo({ totais, restaurante, mesa, situacao }) {
  const linhas = [`<div class="resumo-linha"><span>Subtotal</span><span class="preco">${esc(formatarMoeda(totais.subtotal_centavos))}</span></div>`];
  if (mesa) {
    linhas.push(`<div class="resumo-linha texto-suave"><span>Pedido na mesa ${esc(mesa)}</span><span>sem taxa</span></div>`);
  } else if (restaurante.aceita_entrega) {
    linhas.push('<div class="resumo-linha texto-suave"><span>Taxa de entrega</span><span>escolha o bairro no próximo passo</span></div>');
  }

  let aviso = '';
  const minimo = restaurante.pedido_minimo_centavos || 0;
  if (!mesa && restaurante.aceita_entrega && minimo > 0 && totais.subtotal_centavos < minimo) {
    const falta = formatarMoeda(minimo - totais.subtotal_centavos);
    aviso = `<p class="aviso-minimo">Faltam <strong>${esc(falta)}</strong> para o pedido mínimo de entrega (${esc(formatarMoeda(minimo))}).${restaurante.aceita_retirada ? ' Na retirada não tem mínimo.' : ''}</p>`;
  }

  const botao = situacao.aberto
    ? `<button type="button" class="btn btn-primario btn-bloco" data-acao="finalizar">
         <span>Finalizar pedido</span><span class="preco">${esc(formatarMoeda(totais.subtotal_centavos))}</span>
       </button>`
    : `<button type="button" class="btn btn-primario btn-bloco" data-acao="finalizar" aria-disabled="true">
         <span>Fechado agora</span>${situacao.proximaAbertura ? `<span class="botao-detalhe">abre ${esc(situacao.proximaAbertura)}</span>` : ''}
       </button>`;

  return `<div class="sacola-resumo">${linhas.join('')}</div>${aviso}${botao}`;
}

/**
 * sacola: o objeto de estado.js. contexto(): { restaurante, mesa, situacao }.
 * aoFinalizar(): botão "Finalizar pedido". aoAvisar(texto): aviso rápido.
 */
export function criarSacolaNaTela({ sacola, barra, lateral, dialog, contexto, aoFinalizar, aoAvisar }) {
  const folha = criarFolha(dialog);

  dialog.innerHTML = `
    <div class="folha-caixa">
      <div class="folha-puxador" aria-hidden="true"></div>
      <button type="button" class="btn btn-icone folha-fechar" data-fechar-folha aria-label="Fechar sacola">${icones.fechar}</button>
      <div class="folha-rolagem">
        <h2 id="titulo-sacola" class="sacola-titulo">Sua sacola</h2>
        <div data-conteudo></div>
      </div>
      <div class="folha-rodape folha-rodape-sacola" data-rodape></div>
    </div>`;
  dialog.setAttribute('aria-labelledby', 'titulo-sacola');

  lateral.innerHTML = `
    <div class="sacola-lateral-caixa">
      <h2 class="sacola-titulo">Sua sacola</h2>
      <div class="sacola-lateral-rolagem" data-conteudo></div>
      <div class="sacola-lateral-rodape" data-rodape></div>
    </div>`;

  /** Guarda qual botão tinha o foco, para devolver depois de redesenhar. */
  function lembrarFoco() {
    const ativo = document.activeElement;
    if (!ativo?.dataset?.acao) return null;
    return { acao: ativo.dataset.acao, item: ativo.dataset.item, dentro: ativo.closest('dialog, aside') };
  }

  function devolverFoco(foco) {
    if (!foco?.dentro) return;
    const seletor = foco.item ? `[data-item="${CSS.escape(foco.item)}"]` : `[data-acao="${CSS.escape(foco.acao)}"]`;
    const candidatos = [...foco.dentro.querySelectorAll(seletor)];
    const alvo = candidatos.find((b) => b.dataset.acao === foco.acao) || candidatos[0];
    if (alvo) alvo.focus();
    else foco.dentro.querySelector('.sacola-titulo, .folha-fechar')?.focus();
  }

  function renderizar() {
    const ctx = contexto();
    if (!ctx?.restaurante) return;
    const linhas = sacola.linhas();
    const totais = sacola.totais();
    const foco = lembrarFoco();

    // Barra do rodapé (celular)
    barra.hidden = totais.quantidade === 0;
    barra.innerHTML = `
      <button type="button" class="barra-sacola" data-acao="abrir-sacola"
        aria-label="Ver sacola, ${esc(textoItens(totais.quantidade))}, ${esc(formatarMoeda(totais.subtotal_centavos))}">
        <span class="barra-contador" data-pulo>${totais.quantidade}</span>
        <span class="barra-texto">Ver sacola</span>
        <span class="barra-total preco">${esc(formatarMoeda(totais.subtotal_centavos))}</span>
      </button>`;
    document.body.classList.toggle('com-barra-sacola', totais.quantidade > 0);

    const conteudo = linhas.length ? `<ul class="sacola-itens" role="list">${linhas.map(htmlItem).join('')}</ul>` : htmlVazia();
    const rodape = linhas.length ? htmlResumo({ totais, ...ctx }) : '';
    for (const raiz of [dialog, lateral]) {
      raiz.querySelector('[data-conteudo]').innerHTML = conteudo;
      const r = raiz.querySelector('[data-rodape]');
      r.innerHTML = rodape;
      r.hidden = !rodape;
    }

    // Sacola esvaziou com a folha aberta: fecha a folha.
    if (!linhas.length && folha.aberta) folha.fechar();
    else devolverFoco(foco);
  }

  function aoClicar(e) {
    const botao = e.target.closest('[data-acao]');
    if (!botao) return;
    const { acao, item } = botao.dataset;
    if (acao === 'abrir-sacola') folha.abrir();
    else if (acao === 'mais') sacola.mudarQuantidade(item, 1);
    else if (acao === 'menos') sacola.mudarQuantidade(item, -1);
    else if (acao === 'remover') {
      const nome = sacola.linhas().find((l) => l.id === item)?.nome;
      sacola.remover(item);
      if (nome) aoAvisar(`${nome} saiu da sacola.`);
    } else if (acao === 'finalizar') {
      const { situacao } = contexto();
      if (!situacao.aberto) {
        aoAvisar(situacao.proximaAbertura ? `O restaurante está fechado. Abre ${situacao.proximaAbertura}.` : 'O restaurante não está recebendo pedidos agora.');
        return;
      }
      aoFinalizar();
    }
  }

  barra.addEventListener('click', aoClicar);
  lateral.addEventListener('click', aoClicar);
  dialog.addEventListener('click', aoClicar);

  // Ao virar tela grande, a sacola já aparece na coluna: fecha a folha.
  telaGrande.addEventListener('change', (e) => { if (e.matches && folha.aberta) folha.fechar(); });

  sacola.assinar(renderizar);

  return {
    renderizar,
    /** Fecha a folha da sacola sem voltar no histórico. Devolve true se estava aberta. */
    fecharFolhaSemHistorico() {
      if (!folha.aberta) return false;
      folha.fecharSemHistorico();
      return true;
    },
    /** Animação de "pulo" no contador depois de adicionar. */
    pular() {
      for (const el of document.querySelectorAll('[data-pulo], .sacola-titulo')) {
        el.classList.remove('pulo');
        void el.offsetWidth;
        el.classList.add('pulo');
      }
    },
  };
}
