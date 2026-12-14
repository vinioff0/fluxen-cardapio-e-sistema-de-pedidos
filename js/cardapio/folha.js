// Folha (janela) reaproveitada pelo detalhe do produto e pela sacola.
// Usa <dialog> (prende o foco e fecha com Esc). No celular sobe de baixo; no computador abre no meio.
// Também fecha com toque fora e com o botão Voltar do celular (entrada no histórico).

const pilha = []; // folhas abertas, da mais antiga para a mais nova

const semMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

window.addEventListener('popstate', () => {
  const topo = pilha[pilha.length - 1];
  if (topo) topo.fecharSemHistorico();
});

/** Há alguma folha aberta? (o app.js consulta antes de tratar o Voltar) */
export const algumaFolhaAberta = () => pilha.length > 0;

export function criarFolha(dialog, { aoFechar } = {}) {
  let aberta = false;
  let temporizador;

  function concluir() {
    dialog.classList.remove('saindo');
    if (dialog.open) dialog.close();
    if (!pilha.length) document.documentElement.classList.remove('travado');
    aoFechar?.();
  }

  function animarSaida() {
    const i = pilha.indexOf(folha);
    if (i >= 0) pilha.splice(i, 1);
    clearTimeout(temporizador);
    if (semMovimento()) { concluir(); return; }
    dialog.classList.add('saindo');
    temporizador = setTimeout(concluir, 180);
  }

  const folha = {
    get aberta() { return aberta; },

    abrir() {
      if (aberta) return;
      aberta = true;
      clearTimeout(temporizador);
      dialog.classList.remove('saindo');
      dialog.showModal();
      dialog.querySelector('.folha-rolagem')?.scrollTo(0, 0);
      document.documentElement.classList.add('travado');
      history.pushState({ folha: dialog.id }, '');
      pilha.push(folha);
    },

    /** Fecha pela interface (X, Esc, toque fora, depois de adicionar): desfaz a entrada do histórico. */
    fechar() {
      if (!aberta) return;
      aberta = false;
      animarSaida();
      if (history.state?.folha === dialog.id) history.back();
    },

    /** Fecha porque o usuário apertou Voltar (a entrada do histórico já saiu). */
    fecharSemHistorico() {
      if (!aberta) return;
      aberta = false;
      animarSaida();
    },
  };

  dialog.addEventListener('cancel', (e) => { e.preventDefault(); folha.fechar(); });
  // Clique no fundo escuro: o alvo é o próprio <dialog>, não a caixa de dentro.
  dialog.addEventListener('click', (e) => { if (e.target === dialog) folha.fechar(); });
  dialog.addEventListener('click', (e) => { if (e.target.closest('[data-fechar-folha]')) folha.fechar(); });

  return folha;
}
