// Checkout (finalizar pedido): modo de receber, dados, endereço, pagamento, observação e resumo.
// O navegador só mostra uma estimativa: o criarPedido recalcula tudo a partir do cardápio salvo.

import {
  esc, formatarMoeda, paraCentavos, mascararTelefone, telefoneValido, normalizarTelefone,
  textoTempoEstimado,
} from '../utils.js';
import { lerDadosCliente, salvarDadosCliente, esquecerDadosCliente } from '../estado.js';
import { icones } from './icones.js';

const LIMITES = { nome: 80, rua: 120, numero: 20, complemento: 80, referencia: 120, observacao: 300 };
const FORA_DA_LISTA = 'fora';

const semMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * raiz: o elemento da tela. contexto(): { restaurante, bairros, mesa, situacao }.
 * sacola: estado.js. aoVoltar(): volta ao cardápio. aoEnviar(entrada, cliente) -> Promise (lança Error).
 */
export function criarCheckout(raiz, { contexto, sacola, aoVoltar, aoEnviar }) {
  let enviando = false;

  const $ = (s) => raiz.querySelector(s);
  const $$ = (s) => [...raiz.querySelectorAll(s)];

  /* ---------- Montagem ---------- */

  function htmlModo({ restaurante, mesa, bairros }) {
    if (mesa) {
      return `
        <div class="modo-fixo">${icones.mesa}
          <div><strong>Pedido na mesa ${esc(mesa)}</strong>
          <span class="texto-suave pequeno">Levamos até você · ${esc(textoTempoEstimado(restaurante, 'mesa'))}</span></div>
        </div>
        <input type="hidden" name="modo" value="mesa">`;
    }
    const taxas = bairros.map((b) => b.taxa_centavos);
    const opcoes = [];
    if (restaurante.aceita_entrega) {
      opcoes.push(`
        <label class="escolha">
          <input type="radio" name="modo" value="entrega">
          <span class="escolha-icone">${icones.moto}</span>
          <span class="escolha-texto"><strong>Entrega</strong>
            <span>${esc(textoTempoEstimado(restaurante, 'entrega'))}${taxas.length ? ` · a partir de ${esc(formatarMoeda(Math.min(...taxas)))}` : ''}</span></span>
        </label>`);
    }
    if (restaurante.aceita_retirada) {
      opcoes.push(`
        <label class="escolha">
          <input type="radio" name="modo" value="retirada">
          <span class="escolha-icone">${icones.sacola}</span>
          <span class="escolha-texto"><strong>Retirada</strong>
            <span>${esc(textoTempoEstimado(restaurante, 'retirada'))} · grátis</span></span>
        </label>`);
    }
    return `<div class="escolhas escolhas-2" role="radiogroup" aria-labelledby="titulo-modo">${opcoes.join('')}</div>
      <p class="mensagem-erro" data-erro-para="modo" hidden></p>
      ${restaurante.aceita_retirada && restaurante.endereco
        ? `<p class="info-retirada" data-so-retirada hidden>${icones.mesa}<span>Retire em: <strong>${esc(restaurante.endereco)}</strong></span></p>`
        : ''}`;
  }

  function htmlCampo({ id, rotulo, tipo = 'text', max, extra = '', ajuda = '' }) {
    return `
      <div class="campo" data-campo="${id}">
        <label for="ck-${id}">${rotulo}</label>
        <input id="ck-${id}" name="${id}" class="input" type="${tipo}" maxlength="${max}" ${extra}
          aria-describedby="erro-${id}${ajuda ? ` ajuda-${id}` : ''}">
        ${ajuda ? `<span id="ajuda-${id}" class="ajuda">${ajuda}</span>` : ''}
        <span id="erro-${id}" class="mensagem-erro" hidden></span>
      </div>`;
  }

  function htmlPagamento({ restaurante, mesa }) {
    if (mesa) {
      return `<div class="modo-fixo">${icones.sacola}<div><strong>Pagar no caixa</strong>
        <span class="texto-suave pequeno">Você paga direto no caixa do restaurante.</span></div></div>`;
    }
    return `
      <div class="escolhas" role="radiogroup" aria-labelledby="titulo-pagamento">
        <label class="escolha">
          <input type="radio" name="pagamento" value="pix">
          <span class="escolha-texto"><strong>Pix</strong><span data-texto-pix>Pague na entrega com a chave do restaurante</span></span>
        </label>
        <label class="escolha">
          <input type="radio" name="pagamento" value="cartao">
          <span class="escolha-texto"><strong>Cartão (crédito ou débito)</strong><span data-texto-cartao>A maquininha vai até você</span></span>
        </label>
        <label class="escolha">
          <input type="radio" name="pagamento" value="dinheiro">
          <span class="escolha-texto"><strong>Dinheiro</strong><span>Diga se precisa de troco</span></span>
        </label>
      </div>
      <p class="mensagem-erro" data-erro-para="pagamento" hidden></p>
      <div class="detalhe-pagamento" data-so-pagamento="pix" hidden>
        ${restaurante.chave_pix ? `
          <p class="pequeno texto-suave">Chave Pix do restaurante:</p>
          <div class="chave-pix">
            <code>${esc(restaurante.chave_pix)}</code>
            <button type="button" class="btn btn-secundario" data-copiar-pix>Copiar</button>
          </div>
          <p class="pequeno texto-suave">Mostre o comprovante na entrega ou retirada.</p>` : ''}
      </div>
      <div class="detalhe-pagamento" data-so-pagamento="dinheiro" hidden>
        <div class="campo" data-campo="troco">
          <label for="ck-troco">Troco para quanto?</label>
          <div class="input-dinheiro"><span aria-hidden="true">R$</span>
            <input id="ck-troco" name="troco" class="input" type="text" inputmode="decimal" maxlength="10"
              placeholder="0,00" aria-describedby="erro-troco"></div>
          <span id="erro-troco" class="mensagem-erro" hidden></span>
        </div>
        <label class="caixinha"><input type="checkbox" name="sem_troco"> Não preciso de troco</label>
      </div>`;
  }

  function montar() {
    const ctx = contexto();
    const { restaurante, bairros, mesa } = ctx;
    const opcoesBairro = bairros.map((b) =>
      `<option value="${esc(b.id)}">${esc(b.nome)} · ${esc(formatarMoeda(b.taxa_centavos))}</option>`).join('');

    raiz.innerHTML = `
      <header class="tela-cabeca">
        <button type="button" class="btn btn-icone btn-fantasma" data-voltar aria-label="Voltar ao cardápio">${icones.voltar}</button>
        <div><h1 class="tela-titulo" tabindex="-1">Finalizar pedido</h1>
          <p class="texto-suave pequeno">${esc(restaurante.nome)}</p></div>
      </header>

      <form class="checkout" novalidate>
        <section class="bloco" aria-labelledby="titulo-modo">
          <h2 id="titulo-modo" class="bloco-titulo"><span class="bloco-numero">1</span>Como você quer receber?</h2>
          ${htmlModo(ctx)}
        </section>

        <section class="bloco" aria-labelledby="titulo-dados">
          <h2 id="titulo-dados" class="bloco-titulo"><span class="bloco-numero">2</span>Seus dados</h2>
          ${htmlCampo({ id: 'nome', rotulo: 'Seu nome', max: LIMITES.nome, extra: 'autocomplete="name" autocapitalize="words"' })}
          ${htmlCampo({
            id: 'telefone', rotulo: mesa ? 'WhatsApp (opcional)' : 'WhatsApp', tipo: 'tel', max: 16,
            extra: 'autocomplete="tel-national" inputmode="tel" placeholder="(48) 99999-9999"',
            ajuda: mesa ? '' : 'Para o restaurante falar com você sobre o pedido.',
          })}
        </section>

        <section class="bloco" aria-labelledby="titulo-endereco" data-so-entrega ${mesa ? 'hidden' : ''}>
          <h2 id="titulo-endereco" class="bloco-titulo"><span class="bloco-numero">3</span>Endereço de entrega</h2>
          <div class="campo" data-campo="bairro">
            <label for="ck-bairro">Bairro</label>
            <select id="ck-bairro" name="bairro" class="select" aria-describedby="erro-bairro">
              <option value="">Escolha o bairro</option>
              ${opcoesBairro}
              <option value="${FORA_DA_LISTA}">Meu bairro não está na lista</option>
            </select>
            <span id="erro-bairro" class="mensagem-erro" hidden></span>
          </div>
          <div class="aviso-bairro" data-aviso-bairro hidden>
            <p><strong>Não entregamos nesse bairro ainda.</strong></p>
            ${restaurante.aceita_retirada ? '<button type="button" class="btn btn-secundario" data-trocar-retirada>Prefiro retirar no local</button>' : ''}
          </div>
          <div class="campos-endereco" data-campos-endereco>
            <div class="linha-campos">
              ${htmlCampo({ id: 'rua', rotulo: 'Rua', max: LIMITES.rua, extra: 'autocomplete="address-line1"' })}
              ${htmlCampo({ id: 'numero', rotulo: 'Número', max: LIMITES.numero, extra: 'inputmode="numeric"' })}
            </div>
            ${htmlCampo({ id: 'complemento', rotulo: 'Complemento <span class="opcional">(opcional)</span>', max: LIMITES.complemento, extra: 'autocomplete="address-line2" placeholder="Apto, bloco, casa dos fundos"' })}
            ${htmlCampo({ id: 'referencia', rotulo: 'Ponto de referência <span class="opcional">(opcional)</span>', max: LIMITES.referencia, extra: 'placeholder="Ex.: em frente à padaria"' })}
          </div>
        </section>

        <section class="bloco" aria-labelledby="titulo-pagamento">
          <h2 id="titulo-pagamento" class="bloco-titulo"><span class="bloco-numero" data-numero-pagamento>4</span>Pagamento</h2>
          ${htmlPagamento(ctx)}
        </section>

        <section class="bloco" aria-labelledby="titulo-obs">
          <h2 id="titulo-obs" class="bloco-titulo"><span class="bloco-numero" data-numero-obs>5</span>Observação do pedido <span class="opcional">(opcional)</span></h2>
          <div class="campo">
            <label for="ck-observacao" class="sr-only">Observação do pedido</label>
            <textarea id="ck-observacao" name="observacao" class="textarea" maxlength="${LIMITES.observacao}" rows="2"
              placeholder="Ex.: interfone quebrado, ligar quando chegar"></textarea>
          </div>
        </section>

        <section class="bloco" aria-labelledby="titulo-resumo">
          <div class="bloco-titulo-linha">
            <h2 id="titulo-resumo" class="bloco-titulo"><span class="bloco-numero" data-numero-resumo>6</span>Resumo</h2>
            <button type="button" class="link-botao" data-voltar>Editar sacola</button>
          </div>
          <div data-resumo></div>
        </section>

        <label class="caixinha lembrar"><input type="checkbox" name="lembrar" checked>
          Lembrar meus dados neste aparelho para o próximo pedido</label>

        <div class="erro-envio" data-erro-envio role="alert" hidden></div>
      </form>

      <div class="rodape-fixo">
        <button type="button" class="btn btn-primario btn-bloco btn-enviar" data-enviar></button>
      </div>`;

    preencherComDadosSalvos(ctx);
    atualizar();
  }

  /* ---------- Dados salvos ---------- */

  function preencherComDadosSalvos({ restaurante, bairros, mesa }) {
    const salvo = lerDadosCliente();
    const form = $('form');
    if (salvo) {
      form.nome.value = salvo.nome || '';
      form.telefone.value = mascararTelefone(salvo.telefone || '');
      const e = salvo.endereco || {};
      const bairro = bairros.find((b) => b.nome === e.bairro);
      if (bairro) form.bairro.value = bairro.id;
      form.rua.value = e.rua || '';
      form.numero.value = e.numero || '';
      form.complemento.value = e.complemento || '';
      form.referencia.value = e.referencia || '';
      if (!mesa && salvo.pagamento) {
        const radio = form.querySelector(`input[name="pagamento"][value="${salvo.pagamento}"]`);
        if (radio) radio.checked = true;
      }
    }
    if (!mesa) {
      const modos = $$('input[name="modo"]');
      if (modos.length === 1) modos[0].checked = true;
      else if (modos.length) modos[0].checked = true; // entrega primeiro
    }
    void restaurante;
  }

  /* ---------- Leitura e cálculo ---------- */

  function valor(nome) {
    const campo = $('form').elements[nome];
    if (!campo) return '';
    if (campo instanceof RadioNodeList) return campo.value;
    if (campo.type === 'checkbox') return campo.checked;
    return campo.value;
  }

  function modoAtual() {
    return contexto().mesa ? 'mesa' : valor('modo');
  }

  function calcular() {
    const { restaurante, bairros } = contexto();
    const modo = modoAtual();
    const { subtotal_centavos } = sacola.totais();
    const bairro = modo === 'entrega' ? bairros.find((b) => b.id === valor('bairro')) : null;
    const taxa = bairro ? bairro.taxa_centavos : 0;
    const minimo = modo === 'entrega' ? restaurante.pedido_minimo_centavos || 0 : 0;
    return {
      modo, bairro, taxa, subtotal: subtotal_centavos, total: subtotal_centavos + taxa,
      faltaMinimo: Math.max(0, minimo - subtotal_centavos), minimo,
    };
  }

  /* ---------- Atualização da tela ---------- */

  function atualizar() {
    const ctx = contexto();
    const conta = calcular();
    const { modo } = conta;
    const entrega = modo === 'entrega';

    const blocoEndereco = $('[data-so-entrega]');
    blocoEndereco.hidden = !entrega;
    $('[data-so-retirada]')?.toggleAttribute('hidden', modo !== 'retirada');
    const fora = entrega && valor('bairro') === FORA_DA_LISTA;
    $('[data-aviso-bairro]').hidden = !fora;
    $('[data-campos-endereco]').hidden = fora;

    // Numeração dos blocos muda quando o bloco de endereço some.
    const n = entrega ? 4 : 3;
    $('[data-numero-pagamento]').textContent = n;
    $('[data-numero-obs]').textContent = n + 1;
    $('[data-numero-resumo]').textContent = n + 2;

    const pagamento = valor('pagamento');
    $$('[data-so-pagamento]').forEach((el) => { el.hidden = el.dataset.soPagamento !== pagamento; });
    const ondePaga = modo === 'retirada' ? 'na retirada' : 'na entrega';
    const textoPix = $('[data-texto-pix]');
    if (textoPix) textoPix.textContent = `Pague ${ondePaga} com a chave do restaurante`;
    const textoCartao = $('[data-texto-cartao]');
    if (textoCartao) textoCartao.textContent = modo === 'retirada' ? 'Pague no balcão, na retirada' : 'A maquininha vai até você';

    const troco = $('#ck-troco');
    if (troco) {
      const semTroco = valor('sem_troco');
      troco.disabled = semTroco;
      if (semTroco) limparErro('troco');
    }

    $('[data-resumo]').innerHTML = htmlResumo(ctx, conta);

    const botao = $('[data-enviar]');
    if (enviando) {
      botao.innerHTML = '<span>Enviando seu pedido…</span>';
    } else if (!ctx.situacao.aberto) {
      botao.innerHTML = `<span>Fechado agora</span>${ctx.situacao.proximaAbertura ? `<span class="botao-detalhe">abre ${esc(ctx.situacao.proximaAbertura)}</span>` : ''}`;
    } else {
      botao.innerHTML = `<span>Fazer pedido</span><span class="preco">${esc(formatarMoeda(conta.total))}</span>`;
    }
    botao.setAttribute('aria-disabled', String(enviando || !ctx.situacao.aberto));
  }

  function htmlResumo({ restaurante }, conta) {
    const linhas = sacola.linhas();
    const itens = linhas.map((l) => `
      <li class="resumo-item">
        <span class="resumo-qtd">${l.quantidade}x</span>
        <span class="resumo-item-texto"><strong>${esc(l.nome)}</strong>
          ${l.resumo ? `<span>${esc(l.resumo)}</span>` : ''}
          ${l.observacao ? `<span class="sacola-item-obs">Obs.: ${esc(l.observacao)}</span>` : ''}</span>
        <span class="preco">${esc(formatarMoeda(l.total_centavos))}</span>
      </li>`).join('');

    let taxa = '';
    if (conta.modo === 'entrega') {
      taxa = conta.bairro
        ? `<div class="resumo-linha"><span>Entrega (${esc(conta.bairro.nome)})</span><span class="preco">${esc(formatarMoeda(conta.taxa))}</span></div>`
        : '<div class="resumo-linha texto-suave"><span>Taxa de entrega</span><span>escolha o bairro</span></div>';
    } else if (conta.modo === 'retirada') {
      taxa = '<div class="resumo-linha texto-suave"><span>Retirada no local</span><span>grátis</span></div>';
    }

    const minimo = conta.faltaMinimo > 0
      ? `<p class="aviso-minimo">Faltam <strong>${esc(formatarMoeda(conta.faltaMinimo))}</strong> para o pedido mínimo de entrega (${esc(formatarMoeda(conta.minimo))}).${restaurante.aceita_retirada ? ' Na retirada não tem mínimo.' : ''}</p>`
      : '';

    const tempo = conta.modo ? `<p class="resumo-tempo">${icones.relogio}<span>Tempo estimado: <strong>${esc(textoTempoEstimado(restaurante, conta.modo))}</strong></span></p>` : '';

    return `
      <ul class="resumo-itens" role="list">${itens}</ul>
      <div class="sacola-resumo">
        <div class="resumo-linha"><span>Subtotal</span><span class="preco">${esc(formatarMoeda(conta.subtotal))}</span></div>
        ${taxa}
        <div class="resumo-linha resumo-total"><span>Total</span><span class="preco">${esc(formatarMoeda(conta.total))}</span></div>
      </div>
      ${minimo}${tempo}`;
  }

  /* ---------- Erros nos campos ---------- */

  function mostrarErro(nome, mensagem) {
    const caixa = $(`[data-campo="${nome}"]`);
    const alvo = caixa ? caixa.querySelector('.mensagem-erro') : $(`[data-erro-para="${nome}"]`);
    if (alvo) { alvo.textContent = mensagem; alvo.hidden = false; }
    if (caixa) {
      caixa.classList.add('campo-erro');
      caixa.querySelector('input, select, textarea')?.setAttribute('aria-invalid', 'true');
    }
    return caixa || alvo?.closest('.bloco');
  }

  function limparErro(nome) {
    const caixa = $(`[data-campo="${nome}"]`);
    const alvo = caixa ? caixa.querySelector('.mensagem-erro') : $(`[data-erro-para="${nome}"]`);
    if (alvo) alvo.hidden = true;
    if (caixa) {
      caixa.classList.remove('campo-erro');
      caixa.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
    }
  }

  function limparTodosErros() {
    ['modo', 'nome', 'telefone', 'bairro', 'rua', 'numero', 'pagamento', 'troco'].forEach(limparErro);
    const geral = $('[data-erro-envio]');
    geral.hidden = true;
    geral.innerHTML = '';
  }

  function irPara(elemento) {
    if (!elemento) return;
    elemento.scrollIntoView({ behavior: semMovimento() ? 'auto' : 'smooth', block: 'center' });
    const foco = elemento.matches('input, select, textarea, button') ? elemento : elemento.querySelector('input:not([type=hidden]), select, textarea');
    foco?.focus({ preventScroll: true });
  }

  /** Confere tudo. Devolve a lista de [campo, elemento] com problema. */
  function validar() {
    limparTodosErros();
    const { mesa } = contexto();
    const conta = calcular();
    const problemas = [];
    const erro = (nome, mensagem) => problemas.push(mostrarErro(nome, mensagem));

    if (!conta.modo) erro('modo', 'Escolha entrega ou retirada.');
    if (valor('nome').trim().length < 2) erro('nome', 'Digite seu nome.');
    const telefone = valor('telefone').trim();
    if (!mesa || telefone) {
      if (!telefone) erro('telefone', 'Digite seu WhatsApp com DDD.');
      else if (!telefoneValido(telefone)) erro('telefone', 'Confira o número: precisa do DDD, ex.: (48) 99999-9999.');
    }
    if (conta.modo === 'entrega') {
      const bairro = valor('bairro');
      if (!bairro) erro('bairro', 'Escolha o bairro.');
      else if (bairro === FORA_DA_LISTA) erro('bairro', 'Não entregamos nesse bairro ainda.');
      else {
        if (!valor('rua').trim()) erro('rua', 'Digite a rua.');
        if (!valor('numero').trim()) erro('numero', 'Digite o número (ou "s/n").');
      }
    }
    if (!mesa) {
      const pagamento = valor('pagamento');
      if (!pagamento) erro('pagamento', 'Escolha como vai pagar.');
      if (pagamento === 'dinheiro' && !valor('sem_troco')) {
        const troco = paraCentavos(valor('troco'));
        if (!valor('troco').trim()) erro('troco', 'Diga para quanto é o troco ou marque "Não preciso de troco".');
        else if (!Number.isFinite(troco) || troco < conta.total) {
          erro('troco', `O troco precisa ser para ${formatarMoeda(conta.total)} ou mais.`);
        }
      }
    }
    if (conta.faltaMinimo > 0) {
      problemas.push(mostrarErroGeral(`Faltam ${formatarMoeda(conta.faltaMinimo)} para o pedido mínimo de entrega. Adicione mais itens${contexto().restaurante.aceita_retirada ? ' ou escolha Retirada' : ''}.`));
    }
    return problemas.filter(Boolean);
  }

  function mostrarErroGeral(mensagem, { tentarDeNovo = false } = {}) {
    const geral = $('[data-erro-envio]');
    geral.innerHTML = `<p>${icones.alerta}<span>${esc(mensagem)}</span></p>
      ${tentarDeNovo ? '<button type="button" class="btn btn-secundario" data-enviar>Tentar de novo</button>' : ''}`;
    geral.hidden = false;
    return geral;
  }

  /* ---------- Envio ---------- */

  function montarEntrada() {
    const { restaurante, mesa } = contexto();
    const conta = calcular();
    const entrada = {
      restaurante_id: restaurante.id,
      modo: conta.modo,
      mesa: mesa || null,
      cliente_nome: valor('nome').trim(),
      cliente_telefone: normalizarTelefone(valor('telefone')),
      endereco: null,
      pagamento: mesa ? 'caixa' : valor('pagamento'),
      troco_para_centavos: null,
      observacao: valor('observacao').trim(),
      // Só ids e quantidades: o servidor busca os preços no cardápio salvo.
      itens: sacola.linhas().map((l) => ({
        produto_id: l.produto_id, opcoes_ids: l.opcoes_ids, quantidade: l.quantidade, observacao: l.observacao,
      })),
      total_estimado_centavos: conta.total, // só informativo; nunca usado para cobrar
    };
    if (conta.modo === 'entrega') {
      entrada.endereco = {
        bairro_id: conta.bairro?.id, rua: valor('rua').trim(), numero: valor('numero').trim(),
        complemento: valor('complemento').trim(), referencia: valor('referencia').trim(),
      };
    }
    if (entrada.pagamento === 'dinheiro' && !valor('sem_troco')) entrada.troco_para_centavos = paraCentavos(valor('troco'));
    return entrada;
  }

  function guardarOuEsquecerCliente(entrada) {
    if (!valor('lembrar')) { esquecerDadosCliente(); return; }
    const { bairros } = contexto();
    const anterior = lerDadosCliente() || {};
    const bairro = entrada.endereco ? bairros.find((b) => b.id === entrada.endereco.bairro_id)?.nome : anterior.endereco?.bairro;
    salvarDadosCliente({
      nome: entrada.cliente_nome,
      telefone: entrada.cliente_telefone,
      endereco: entrada.endereco ? { ...entrada.endereco, bairro } : anterior.endereco || {},
      pagamento: entrada.pagamento !== 'caixa' ? entrada.pagamento : anterior.pagamento,
    });
  }

  /** Traduz os erros do criarPedido para mensagens claras e ajusta a tela. */
  function tratarErroDeEnvio(erro) {
    const msg = String(erro?.message || '');
    const { restaurante } = contexto();
    if (msg === 'FECHADO') return mostrarErroGeral('O restaurante fechou agora há pouco e não está recebendo pedidos. Sua sacola continua salva.');
    if (msg.startsWith('ESGOTADO:')) {
      const produtoId = msg.slice('ESGOTADO:'.length);
      const nomes = sacola.linhas().filter((l) => l.produto_id === produtoId).map((l) => l.nome);
      sacola.linhas().filter((l) => l.produto_id === produtoId).forEach((l) => sacola.remover(l.id));
      if (!sacola.linhas().length) { aoVoltar(); return null; }
      atualizar();
      return mostrarErroGeral(`${nomes[0] || 'Um item'} acabou de esgotar e saiu da sacola. Confira o novo total e envie de novo.`);
    }
    if (msg === 'MINIMO') return mostrarErroGeral(`O pedido mínimo para entrega é ${formatarMoeda(restaurante.pedido_minimo_centavos)}.`);
    if (msg === 'BAIRRO') return mostrarErro('bairro', 'Esse bairro não está mais na área de entrega. Escolha outro.');
    if (erro instanceof TypeError || /fetch|network|rede/i.test(msg)) {
      return mostrarErroGeral('Não foi possível enviar: verifique sua internet. Sua sacola continua salva.', { tentarDeNovo: true });
    }
    return mostrarErroGeral(msg || 'Não foi possível enviar o pedido. Tente de novo.', { tentarDeNovo: true });
  }

  async function enviar() {
    if (enviando) return;
    const { situacao } = contexto();
    if (!situacao.aberto) {
      irPara(mostrarErroGeral(situacao.proximaAbertura
        ? `O restaurante está fechado. Abre ${situacao.proximaAbertura}.`
        : 'O restaurante não está recebendo pedidos agora.'));
      return;
    }
    if (!sacola.linhas().length) { aoVoltar(); return; }
    const problemas = validar();
    if (problemas.length) { irPara(problemas[0]); return; }

    const entrada = montarEntrada();
    enviando = true;
    atualizar();
    try {
      const resultado = await aoEnviar(entrada);
      guardarOuEsquecerCliente(entrada);
      return resultado;
    } catch (erro) {
      console.warn(erro);
      enviando = false;
      atualizar();
      irPara(tratarErroDeEnvio(erro));
    } finally {
      enviando = false;
    }
    return null;
  }

  /* ---------- Eventos ---------- */

  raiz.addEventListener('input', (e) => {
    const alvo = e.target;
    if (alvo.name === 'telefone') {
      const posFinal = alvo.selectionStart === alvo.value.length;
      alvo.value = mascararTelefone(alvo.value);
      if (posFinal) alvo.setSelectionRange(alvo.value.length, alvo.value.length);
    }
    if (alvo.name === 'troco') alvo.value = alvo.value.replace(/[^\d,.]/g, '');
    if (alvo.name) limparErro(alvo.name);
  });

  raiz.addEventListener('change', (e) => {
    const nome = e.target.name;
    if (nome) limparErro(nome);
    if (nome === 'modo' || nome === 'bairro') $('[data-erro-envio]').hidden = true;
    atualizar();
  });

  raiz.addEventListener('focusout', (e) => {
    const alvo = e.target;
    if (alvo.name === 'troco' && alvo.value.trim()) {
      const c = paraCentavos(alvo.value);
      if (Number.isFinite(c) && c > 0) alvo.value = formatarMoeda(c).replace(/^R\$\s?/, '');
    }
  });

  raiz.addEventListener('click', async (e) => {
    if (e.target.closest('[data-voltar]')) { aoVoltar(); return; }
    if (e.target.closest('[data-trocar-retirada]')) {
      const radio = $('input[name="modo"][value="retirada"]');
      if (radio) { radio.checked = true; limparErro('bairro'); atualizar(); radio.focus(); }
      return;
    }
    if (e.target.closest('[data-copiar-pix]')) {
      const botao = e.target.closest('[data-copiar-pix]');
      try {
        await navigator.clipboard.writeText(contexto().restaurante.chave_pix);
        botao.textContent = 'Copiado!';
      } catch {
        botao.textContent = 'Selecione e copie';
      }
      setTimeout(() => { botao.textContent = 'Copiar'; }, 2000);
      return;
    }
    if (e.target.closest('[data-enviar]')) enviar();
  });

  raiz.addEventListener('submit', (e) => { e.preventDefault(); enviar(); });

  return {
    /** Monta a tela do zero (ao abrir). */
    abrir() {
      enviando = false;
      montar();
      $('.tela-titulo').focus({ preventScroll: true });
    },
    /** Sacola ou cardápio mudou com a tela aberta. */
    atualizar() {
      if (raiz.querySelector('form')) atualizar();
    },
  };
}
