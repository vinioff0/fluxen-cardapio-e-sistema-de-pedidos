// Configuração geral do Fluxen Pedidos.
// Com SUPABASE_URL e SUPABASE_ANON_KEY vazios, o app roda em MODO DEMONSTRAÇÃO
// (dados de exemplo no navegador). Preencha os dois só na Etapa 8 (projeto real).
// Nunca coloque aqui a chave "service_role" do Supabase.

export const CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',

  // Fuso usado para exibir horas e calcular "aberto agora".
  FUSO: 'America/Sao_Paulo',

  // Na demonstração, os restaurantes aparecem abertos em qualquer horário
  // (um cliente pode abrir o link às 10h). A chave Aberto/Fechado do painel continua valendo.
  DEMO_SEMPRE_ABERTO: true,

  // Restaurante aberto quando a URL não tem ?r=
  RESTAURANTE_PADRAO: 'hamburgueria',

  // Botão de venda na faixa "Modo demonstração". Vazio = botão escondido.
  FLUXEN_LINK: '',
  FLUXEN_TEXTO_CTA: 'Quero um cardápio assim',

  // Prefixo das chaves salvas no localStorage.
  CHAVE_STORAGE: 'fluxen-pedidos',
};

export const MODO_DEMO = !CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_ANON_KEY;
