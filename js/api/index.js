// Ponto único de acesso aos dados. As telas importam daqui e nunca falam
// direto com o Supabase ou com o localStorage.
//   import { api, MODO_DEMO } from './js/api/index.js';

import { MODO_DEMO } from '../config.js';

const modulo = MODO_DEMO ? await import('./api-local.js') : await import('./api-supabase.js');

export const api = modulo.api;
export { MODO_DEMO };
