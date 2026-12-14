// API do MODO REAL (Supabase). Será escrita na Etapa 8.
// Por enquanto só tem os mesmos nomes de função do api-local.js, para a interface ficar igual.

import { estaAberto } from '../utils.js';

const METODOS = [
  'listarRestaurantes', 'carregarRestaurante', 'criarPedido', 'acompanharPedido',
  'sessao', 'login', 'logout', 'listarPedidos', 'mudarStatus',
  'salvarCategoria', 'excluirCategoria', 'salvarProduto', 'excluirProduto', 'alternarEsgotado', 'reordenar',
  'salvarConfiguracoes', 'salvarBairros', 'resumoDoDia',
];
const ASSINATURAS = ['assinarPedido', 'assinarPedidos', 'assinarCardapio'];

const naoConfigurado = () => new Error('O modo real (Supabase) ainda não foi configurado. Ele é feito na Etapa 8.');

export const api = { modo: 'supabase', estaAberto: (restaurante, agora) => estaAberto(restaurante, agora) };
for (const nome of METODOS) api[nome] = async () => { throw naoConfigurado(); };
for (const nome of ASSINATURAS) api[nome] = () => { throw naoConfigurado(); };
