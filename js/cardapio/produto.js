// Detalhe do produto: grupos de opções (rádio, caixinha ou contador), observação,
// quantidade e o botão "Adicionar · R$ total".

import { esc, formatarMoeda } from '../utils.js';
import { validarEscolhas, calcularPrecoUnitario, precoAPartirDe } from '../precos.js';
import { LIMITES_SACOLA } from '../estado.js';
import { criarFolha } from './folha.js';
import { iconeCategoria, icones } from './icones.js';

const ativas = (grupo) => (grupo.opcoes || []).filter((o) => o.ativo !== false);

/**
 * Tipo de controle do grupo (decisão 22):
 * - rádio quando só dá para escolher 1;
 * - contador +/− quando há opções pagas que podem repetir (ex.: 2x Bacon);
 * - caixinha quando as opções são grátis ou sabores (não faz sentido repetir).
 */
function tipoDoGrupo(grupo) {
  if (grupo.maximo === 1) return 'radio';
  if (grupo.cobranca !== 'maior' && ativas(grupo).some((o) => o.preco_centavos > 0)) return 'contador';
  return 'caixa';
}

function dicaDoGrupo(grupo) {
  const { minimo, maximo } = grupo;
  let texto;
  if (maximo === 1) texto = minimo >= 1 ? 'Escolha 1 opção' : 'Opcional · escolha até 1';
  else if (minimo === 0) texto = `Opcional · escolha até ${maximo}`;
  else if (minimo === maximo) texto = `Escolha ${maximo} opções`;
  else texto = `Escolha de ${minimo} a ${maximo}`;
  const precos = new Set(ativas(grupo).map((o) => o.preco_centavos));
  if (grupo.cobranca === 'maior' && precos.size > 1) texto += ' · no meio a meio, vale o preço do sabor mais caro';
  return texto;
}

const textoMais = (o) => (o.preco_centavos > 0 ? `+ ${formatarMoeda(o.preco_centavos)}` : '');

/**
 * O primeiro grupo obrigatório de escolha única com preços (ex.: Tamanho) define o preço:
 * nele mostramos o preço final ("R$ 45,90"), e não "+ R$ 39,90".
 */
function grupoQueDefinePreco(produto) {
  return (produto.grupos || []).find((g) => g.minimo >= 1 && g.maximo === 1 && g.cobranca !== 'maior'
    && ativas(g).some((o) => o.preco_centavos > 0)) || null;
}

function htmlOpcoes(grupo, tipo, produto) {
  const definePreco = grupoQueDefinePreco(produto)?.id === grupo.id;
  const textoPrecoOpcao = definePreco
    ? (o) => formatarMoeda((produto.preco_centavos || 0) + (o.preco_centavos || 0))
    : textoMais;
  const nome = `g-${grupo.id}`;
  if (tipo === 'radio') {
    const nenhuma = grupo.minimo === 0
      ? `<label class="opcao">
          <input type="radio" name="${esc(nome)}" value="" checked>
          <span class="opcao-nome">Nenhuma</span><span class="opcao-preco"></span>
        </label>`
      : '';
    return nenhuma + ativas(grupo).map((o) => `
      <label class="opcao">
        <input type="radio" name="${esc(nome)}" value="${esc(o.id)}">
        <span class="opcao-nome">${esc(o.nome)}</span>
        <span class="opcao-preco">${esc(textoPrecoOpcao(o))}</span>
      </label>`).join('');
  }
  if (tipo === 'caixa') {
    return ativas(grupo).map((o) => `
      <label class="opcao">
        <input type="checkbox" name="${esc(nome)}" value="${esc(o.id)}">
        <span class="opcao-nome">${esc(o.nome)}</span>
        <span class="opcao-preco">${esc(textoPrecoOpcao(o))}</span>
      </label>`).join('');
  }
  return ativas(grupo).map((o) => `
    <div class="opcao opcao-contador" data-opcao="${esc(o.id)}">
      <span class="opcao-nome">${esc(o.nome)}</span>
      <span class="opcao-preco">${esc(textoPrecoOpcao(o))}</span>
      <span class="contador contador-pequeno">
        <button type="button" class="contador-botao" data-menos="${esc(o.id)}" aria-label="Tirar 1 ${esc(o.nome)}" hidden>${icones.menos}</button>
        <span class="contador-valor" data-qtd="${esc(o.id)}" hidden>0</span>
        <button type="button" class="contador-botao" data-mais="${esc(o.id)}" aria-label="Adicionar 1 ${esc(o.nome)}">${icones.mais}</button>
      </span>
    </div>`).join('');
}

function htmlGrupo(grupo, produto) {
  const tipo = tipoDoGrupo(grupo);
  return `
    <fieldset class="grupo" data-grupo="${esc(grupo.id)}" data-tipo="${tipo}">
      <legend class="grupo-cabeca">
        <span class="grupo-nome">${esc(grupo.nome)}</span>
        <span class="grupo-dica">${esc(dicaDoGrupo(grupo))}</span>
      </legend>
      ${grupo.minimo >= 1 ? '<span class="etiqueta-grupo" data-etiqueta>Obrigatório</span>' : ''}
      <p class="grupo-erro" data-erro hidden></p>
      <div class="grupo-opcoes">${htmlOpcoes(grupo, tipo, produto)}</div>
    </fieldset>`;
}

/**
 * opcoes: { aoAdicionar(produto, opcoesIds, observacao, quantidade) -> {ok, mensagem?},
 *           situacao() -> resultado de estaAberto, aoAvisar(texto) }
 */
export function criarDetalheProduto(dialog, { aoAdicionar, situacao, aoAvisar }) {
  const folha = criarFolha(dialog);
  let produto = null;
  let escolhas = new Map(); // grupoId -> [opcaoId, ...] (repetido = contador)
  let quantidade = 1;

  const $ = (seletor) => dialog.querySelector(seletor);

  function opcoesIds() {
    return [...escolhas.values()].flat();
  }

  function errosPorGrupo() {
    const { erros } = validarEscolhas(produto, opcoesIds());
    return new Map(erros.filter((e) => e.grupo_id).map((e) => [e.grupo_id, e.mensagem]));
  }

  function mensagemCurta(grupo) {
    return grupo.minimo === 1 ? 'Escolha 1 opção para continuar.' : `Escolha pelo menos ${grupo.minimo} opções.`;
  }

  /** Atualiza contadores, limites, etiquetas e o botão depois de cada mudança. */
  function atualizar() {
    const erros = errosPorGrupo();
    for (const grupo of produto.grupos || []) {
      const caixa = dialog.querySelector(`[data-grupo="${CSS.escape(grupo.id)}"]`);
      if (!caixa) continue;
      const escolhidas = escolhas.get(grupo.id) || [];
      const cheio = escolhidas.length >= grupo.maximo;

      if (caixa.dataset.tipo === 'caixa') {
        caixa.querySelectorAll('input[type="checkbox"]').forEach((input) => {
          input.disabled = !input.checked && cheio;
          input.closest('.opcao').classList.toggle('opcao-bloqueada', input.disabled);
        });
      }
      if (caixa.dataset.tipo === 'contador') {
        caixa.querySelectorAll('[data-opcao]').forEach((linha) => {
          const id = linha.dataset.opcao;
          const qtd = escolhidas.filter((x) => x === id).length;
          linha.querySelector('[data-qtd]').textContent = qtd;
          linha.querySelector('[data-qtd]').hidden = qtd === 0;
          linha.querySelector('[data-menos]').hidden = qtd === 0;
          linha.querySelector('[data-mais]').disabled = cheio;
          linha.classList.toggle('opcao-marcada', qtd > 0);
        });
      }

      const etiqueta = caixa.querySelector('[data-etiqueta]');
      if (etiqueta) {
        const completo = !erros.has(grupo.id);
        etiqueta.textContent = completo ? 'Pronto' : 'Obrigatório';
        etiqueta.classList.toggle('etiqueta-pronta', completo);
      }
      if (!erros.has(grupo.id)) {
        caixa.classList.remove('grupo-pendente');
        caixa.querySelector('[data-erro]').hidden = true;
      }
    }

    const unitario = calcularPrecoUnitario(produto, opcoesIds());
    const botao = $('[data-adicionar]');
    const aberto = situacao().aberto;
    const valido = erros.size === 0;
    botao.setAttribute('aria-disabled', String(!valido || !aberto));
    $('[data-qtd-produto]').textContent = quantidade;
    $('[data-qtd-menos]').disabled = quantidade <= 1;
    $('[data-qtd-mais]').disabled = quantidade >= LIMITES_SACOLA.quantidade;

    if (!aberto) {
      const prox = situacao().proximaAbertura;
      botao.innerHTML = `<span>Fechado agora</span>${prox ? `<span class="botao-detalhe">abre ${esc(prox)}</span>` : ''}`;
    } else if (valido) {
      botao.innerHTML = `<span>Adicionar</span><span class="preco">${esc(formatarMoeda(unitario * quantidade))}</span>`;
    } else {
      // Ainda falta escolher: mostra o menor preço possível com as escolhas feitas até agora.
      const base = precoAPartirDe(produto);
      const minimo = Math.max(unitario, base.centavos);
      const prefixo = base.variavel ? '<span class="botao-detalhe">a partir de</span> ' : '';
      botao.innerHTML = `<span>Adicionar</span><span class="preco">${prefixo}${esc(formatarMoeda(minimo * quantidade))}</span>`;
    }
  }

  function mostrarPendente() {
    const erros = errosPorGrupo();
    let primeiro = null;
    for (const grupo of produto.grupos || []) {
      if (!erros.has(grupo.id)) continue;
      const caixa = dialog.querySelector(`[data-grupo="${CSS.escape(grupo.id)}"]`);
      const erro = caixa.querySelector('[data-erro]');
      erro.textContent = mensagemCurta(grupo);
      erro.hidden = false;
      caixa.classList.remove('grupo-pendente');
      void caixa.offsetWidth; // reinicia a animação
      caixa.classList.add('grupo-pendente');
      primeiro ??= caixa;
    }
    if (primeiro) {
      const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      primeiro.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' });
      primeiro.querySelector('input, button:not([hidden])')?.focus({ preventScroll: true });
    }
  }

  function aoMudarInput(e) {
    const input = e.target;
    const caixa = input.closest('[data-grupo]');
    if (!caixa) return;
    const id = caixa.dataset.grupo;
    if (input.type === 'radio') escolhas.set(id, input.value ? [input.value] : []);
    if (input.type === 'checkbox') {
      const marcadas = [...caixa.querySelectorAll('input[type="checkbox"]:checked')].map((i) => i.value);
      escolhas.set(id, marcadas);
    }
    atualizar();
  }

  function aoClicar(e) {
    const mais = e.target.closest('[data-mais]');
    const menos = e.target.closest('[data-menos]');
    if (mais || menos) {
      const caixa = e.target.closest('[data-grupo]');
      const grupo = produto.grupos.find((g) => g.id === caixa.dataset.grupo);
      const lista = [...(escolhas.get(grupo.id) || [])];
      if (mais && lista.length < grupo.maximo) lista.push(mais.dataset.mais);
      if (menos) {
        const i = lista.lastIndexOf(menos.dataset.menos);
        if (i >= 0) lista.splice(i, 1);
      }
      escolhas.set(grupo.id, lista);
      atualizar();
      // Se o botão − sumiu (chegou a zero), devolve o foco para o +.
      if (menos && menos.hidden) caixa.querySelector(`[data-mais="${CSS.escape(menos.dataset.menos)}"]`)?.focus();
      return;
    }
    if (e.target.closest('[data-qtd-menos]')) { quantidade = Math.max(1, quantidade - 1); atualizar(); return; }
    if (e.target.closest('[data-qtd-mais]')) { quantidade = Math.min(LIMITES_SACOLA.quantidade, quantidade + 1); atualizar(); return; }
    if (e.target.closest('[data-adicionar]')) adicionar();
  }

  function adicionar() {
    const s = situacao();
    if (!s.aberto) {
      aoAvisar(s.proximaAbertura ? `O restaurante está fechado. Abre ${s.proximaAbertura}.` : 'O restaurante não está recebendo pedidos agora.');
      return;
    }
    if (errosPorGrupo().size) { mostrarPendente(); return; }
    const observacao = $('[data-observacao]').value;
    const resultado = aoAdicionar(produto, opcoesIds(), observacao, quantidade);
    if (resultado?.ok === false) { aoAvisar(resultado.mensagem); return; }
    folha.fechar();
  }

  function montar(icone) {
    const { centavos, variavel } = precoAPartirDe(produto);
    dialog.innerHTML = `
      <div class="folha-caixa">
        <div class="folha-puxador" aria-hidden="true"></div>
        <button type="button" class="btn btn-icone folha-fechar" data-fechar-folha aria-label="Fechar">${icones.fechar}</button>
        <div class="folha-rolagem">
          <div class="detalhe-foto">${produto.foto_url
            ? `<img src="${esc(produto.foto_url)}" alt="" onerror="this.remove()">`
            : iconeCategoria(icone)}</div>
          <div class="detalhe-cabeca">
            <h2 id="produto-nome" class="detalhe-nome">${esc(produto.nome)}</h2>
            ${produto.descricao ? `<p class="detalhe-descricao">${esc(produto.descricao)}</p>` : ''}
            <p class="detalhe-preco preco">${variavel ? '<span class="produto-a-partir">a partir de</span> ' : ''}${esc(formatarMoeda(centavos))}</p>
          </div>
          ${(produto.grupos || []).filter((g) => ativas(g).length).map((g) => htmlGrupo(g, produto)).join('')}
          <div class="campo detalhe-observacao">
            <label for="obs-produto">Alguma observação?</label>
            <textarea id="obs-produto" class="textarea" data-observacao maxlength="${LIMITES_SACOLA.observacao}"
              rows="2" placeholder="Ex.: sem cebola, molho à parte"></textarea>
            <span class="contagem" data-contagem aria-live="polite">0/${LIMITES_SACOLA.observacao}</span>
          </div>
        </div>
        <div class="folha-rodape">
          <div class="contador" role="group" aria-label="Quantidade">
            <button type="button" class="contador-botao" data-qtd-menos aria-label="Diminuir quantidade">${icones.menos}</button>
            <span class="contador-valor" data-qtd-produto aria-live="polite">1</span>
            <button type="button" class="contador-botao" data-qtd-mais aria-label="Aumentar quantidade">${icones.mais}</button>
          </div>
          <button type="button" class="btn btn-primario btn-adicionar" data-adicionar></button>
        </div>
      </div>`;
    dialog.setAttribute('aria-labelledby', 'produto-nome');
    const obs = $('[data-observacao]');
    obs.addEventListener('input', () => {
      $('[data-contagem]').textContent = `${obs.value.length}/${LIMITES_SACOLA.observacao}`;
    });
  }

  dialog.addEventListener('change', aoMudarInput);
  dialog.addEventListener('click', aoClicar);

  return {
    abrir(novoProduto, icone) {
      produto = novoProduto;
      escolhas = new Map((produto.grupos || []).map((g) => [g.id, []]));
      quantidade = 1;
      montar(icone);
      atualizar();
      folha.abrir();
      dialog.querySelector('.folha-fechar').focus();
    },
    /** O cardápio mudou (ex.: fechou): atualiza o botão se a folha estiver aberta. */
    atualizarSeAberta(produtosAtuais) {
      if (!folha.aberta || !produto) return;
      const atual = produtosAtuais.find((p) => p.id === produto.id);
      if (!atual || atual.esgotado) {
        folha.fechar();
        aoAvisar(`${produto.nome} acabou de esgotar.`);
        return;
      }
      atualizar();
    },
  };
}
