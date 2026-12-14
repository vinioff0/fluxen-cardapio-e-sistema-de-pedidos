// Ícones em SVG (traço, herdam a cor do texto com currentColor).
// Categorias usam o campo "icone" do banco; um nome desconhecido cai no ícone padrão.

const svg = (conteudo, extra = '') =>
  `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"${extra}>${conteudo}</svg>`;

const CATEGORIAS = {
  burger: '<path d="M4 10a8 6 0 0 1 16 0z"/><path d="M3.5 13.5h17"/><path d="M4 17h16a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z"/><path d="M9 7.5h.01M12 6.5h.01M15 7.5h.01"/>',
  fritas: '<path d="M6 10h12l-1.6 10.2a1 1 0 0 1-1 .8H8.6a1 1 0 0 1-1-.8z"/><path d="M8 10V4.5M10.7 10V3M13.3 10V3.5M16 10V5"/><path d="M8.5 14.5a3.5 3.5 0 0 0 7 0"/>',
  bebida: '<path d="M6 7h12l-1.5 13a1 1 0 0 1-1 .9h-7a1 1 0 0 1-1-.9z"/><path d="M12 7l2-4h3"/><path d="M6.6 12h10.8"/>',
  sobremesa: '<path d="M5 11a7 7 0 0 1 14 0z"/><path d="M5 11l2 9h10l2-9"/><path d="M12 4V2.5"/><circle cx="12" cy="4.5" r="0.6"/>',
  pizza: '<path d="M12 21L3.2 6.2a15 15 0 0 1 17.6 0z"/><path d="M4.8 9a12 12 0 0 1 14.4 0"/><circle cx="10" cy="11.5" r="1.1"/><circle cx="14" cy="13" r="1.1"/><circle cx="12" cy="16.5" r="1"/>',
  combo: '<rect x="3" y="9" width="11" height="12" rx="2"/><path d="M3 13h11"/><path d="M16 21h3.5a1 1 0 0 0 1-.9L21.5 9H16"/><path d="M18 9l1-5h2"/>',
  acai: '<path d="M4 10h16l-1.8 8.4a3 3 0 0 1-2.9 2.4H8.7a3 3 0 0 1-2.9-2.4z"/><circle cx="9" cy="7.5" r="1.6"/><circle cx="13" cy="6.5" r="1.6"/><circle cx="16.2" cy="8.2" r="1.3"/><path d="M8 14h8"/>',
  padrao: '<path d="M4 12a8 8 0 0 1 16 0"/><path d="M2.5 12h19"/><path d="M5 16h14"/><path d="M12 4V3"/>',
};

export function iconeCategoria(nome) {
  return svg(CATEGORIAS[nome] || CATEGORIAS.padrao);
}

export const icones = {
  busca: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
  fechar: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  relogio: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  moto: svg('<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M9 17h5l3-6h-4"/><path d="M14 6h2l2 5"/><path d="M6 14l2-4h4"/>'),
  sacola: svg('<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>'),
  mesa: svg('<path d="M3 9h18"/><path d="M6 9v11M18 9v11"/><path d="M5 5h14"/>'),
  estrela: svg('<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>'),
  mais: svg('<path d="M12 5v14M5 12h14"/>'),
  menos: svg('<path d="M5 12h14"/>'),
  lixeira: svg('<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6.5 7l1 13h9l1-13"/><path d="M10 11v5M14 11v5"/>'),
  voltar: svg('<path d="M15 5l-7 7 7 7"/>'),
  seta: svg('<path d="M9 5l7 7-7 7"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  whatsapp: svg('<path d="M4 20l1.3-4A8 8 0 1 1 8.4 19z"/><path d="M9.5 9.5c.3 1.8 2.2 4 4.3 4.6l1.2-1.2 1.8.9c-.3 1-1.2 1.7-2.3 1.6-3.2-.4-6-3.2-6.4-6.4-.1-1.1.6-2 1.6-2.3l.9 1.8z"/>'),
  alerta: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5"/><path d="M12 16.5h.01"/>'),
};
