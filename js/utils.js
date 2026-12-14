// Funções utilitárias puras, usadas pelo cardápio, pelo painel e pelas duas APIs.
import { CONFIG, MODO_DEMO } from './config.js';

/* ---------- Segurança ---------- */

const MAPA_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escapa texto vindo de dados antes de colocar dentro de HTML. */
export function esc(valor) {
  if (valor === null || valor === undefined) return '';
  return String(valor).replace(/[&<>"']/g, (c) => MAPA_ESC[c]);
}

/* ---------- Dinheiro (sempre em centavos) ---------- */

const formatoMoeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 3290 -> "R$ 32,90" */
export function formatarMoeda(centavos) {
  return formatoMoeda.format((Number(centavos) || 0) / 100);
}

/** "100", "100,50", "1.234,56" ou 12.5 -> centavos (inteiro). Texto inválido -> null. */
export function paraCentavos(valor) {
  if (typeof valor === 'number') return Number.isFinite(valor) ? Math.round(valor * 100) : null;
  let texto = String(valor ?? '').replace(/[^\d,.-]/g, '');
  if (!texto) return null;
  if (texto.includes(',')) texto = texto.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(texto)) texto = texto.replace(/\./g, '');
  const numero = Number(texto);
  return Number.isFinite(numero) ? Math.round(numero * 100) : null;
}

/* ---------- Datas e horas (fuso America/Sao_Paulo) ---------- */

const pad = (n) => String(n).padStart(2, '0');
const DIAS_EN = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const fmtPartes = new Intl.DateTimeFormat('en-US', {
  timeZone: CONFIG.FUSO, hourCycle: 'h23', weekday: 'short',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});
const fmtHora = new Intl.DateTimeFormat('pt-BR', { timeZone: CONFIG.FUSO, hour: '2-digit', minute: '2-digit' });
const fmtData = new Intl.DateTimeFormat('pt-BR', { timeZone: CONFIG.FUSO, day: '2-digit', month: '2-digit', year: 'numeric' });

/** Ano, mês, dia, hora, minuto e dia da semana (0 = domingo) no fuso do restaurante. */
export function partesNoFuso(data = new Date()) {
  const p = {};
  for (const { type, value } of fmtPartes.formatToParts(new Date(data))) p[type] = value;
  return {
    ano: Number(p.year), mes: Number(p.month), dia: Number(p.day),
    hora: Number(p.hour) % 24, minuto: Number(p.minute), diaSemana: DIAS_EN[p.weekday],
  };
}

/** Data no formato "2026-12-13", no fuso do restaurante. */
export function diaISO(data = new Date()) {
  const p = partesNoFuso(data);
  return `${p.ano}-${pad(p.mes)}-${pad(p.dia)}`;
}

/** somarDiasISO('2026-12-13', -1) -> '2026-12-12' */
export function somarDiasISO(iso, dias) {
  const [a, m, d] = iso.split('-').map(Number);
  const data = new Date(Date.UTC(a, m - 1, d + dias));
  return `${data.getUTCFullYear()}-${pad(data.getUTCMonth() + 1)}-${pad(data.getUTCDate())}`;
}

export const formatarHora = (data) => fmtHora.format(new Date(data));
export const formatarData = (data) => fmtData.format(new Date(data));
export const formatarDataHora = (data) => `${formatarData(data)} ${formatarHora(data)}`;

/** Minutos inteiros entre duas datas. */
export function minutosDesde(desde, agora = new Date()) {
  return Math.max(0, Math.floor((new Date(agora) - new Date(desde)) / 60000));
}

/** "agora", "há 4 min", "há 1h 20min" */
export function textoTempoDecorrido(desde, agora = new Date()) {
  const min = minutosDesde(desde, agora);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  const resto = min % 60;
  return resto ? `há ${h}h ${resto}min` : `há ${h}h`;
}

/* ---------- Horário de funcionamento ---------- */

const NOMES_DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const paraMinutos = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
const normalizarHora = (hhmm) => {
  const total = paraMinutos(hhmm);
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
};

function turnosDoDia(horarios, dia) {
  const turnos = horarios?.[String(dia)];
  return Array.isArray(turnos) ? turnos.filter((t) => Array.isArray(t) && t.length === 2) : [];
}

function calcularProximaAbertura(horarios, diaSemana, minutoAtual) {
  for (let i = 0; i <= 7; i++) {
    const dia = (diaSemana + i) % 7;
    const inicios = turnosDoDia(horarios, dia)
      .map(([inicio]) => inicio)
      .filter((inicio) => i > 0 || paraMinutos(inicio) > minutoAtual)
      .sort((a, b) => paraMinutos(a) - paraMinutos(b));
    if (inicios.length) {
      const quando = i === 0 ? 'hoje' : i === 1 ? 'amanhã' : NOMES_DIAS[dia];
      return `${quando} às ${normalizarHora(inicios[0])}`;
    }
  }
  return null;
}

/**
 * Diz se o restaurante está aberto agora.
 * Considera a chave manual do painel, os turnos do dia (ex.: 11h–14h e 18h–23h)
 * e turnos que passam da meia-noite. Na demonstração, DEMO_SEMPRE_ABERTO ignora o horário
 * (passe { ignorarHorario: false } para testar o horário real).
 * @returns {{aberto: boolean, proximaAbertura: string|null, motivo: null|'manual'|'horario'|'inativo'}}
 */
export function estaAberto(restaurante, agora = new Date(), opcoes = {}) {
  const { ignorarHorario = MODO_DEMO && CONFIG.DEMO_SEMPRE_ABERTO } = opcoes;
  if (!restaurante || restaurante.ativo === false) return { aberto: false, proximaAbertura: null, motivo: 'inativo' };
  if (restaurante.aberto_manual === false) return { aberto: false, proximaAbertura: null, motivo: 'manual' };
  if (ignorarHorario) return { aberto: true, proximaAbertura: null, motivo: null };

  const horarios = restaurante.horarios || {};
  const p = partesNoFuso(agora);
  const minuto = p.hora * 60 + p.minuto;

  for (const [inicio, fim] of turnosDoDia(horarios, p.diaSemana)) {
    const a = paraMinutos(inicio);
    const b = paraMinutos(fim);
    const dentro = a < b ? minuto >= a && minuto < b : minuto >= a; // a > b: vira a meia-noite
    if (dentro) return { aberto: true, proximaAbertura: null, motivo: null };
  }
  // Turno de ontem que passou da meia-noite (ex.: 18:00–02:00)
  for (const [inicio, fim] of turnosDoDia(horarios, (p.diaSemana + 6) % 7)) {
    const a = paraMinutos(inicio);
    const b = paraMinutos(fim);
    if (a > b && minuto < b) return { aberto: true, proximaAbertura: null, motivo: null };
  }
  return { aberto: false, proximaAbertura: calcularProximaAbertura(horarios, p.diaSemana, minuto), motivo: 'horario' };
}

/** Texto curto dos horários: ["Ter a Dom: 18:00–23:30"] ou ["Todos os dias: 13:00–22:00"]. */
export function descreverHorarios(horarios) {
  const textoDia = (d) => turnosDoDia(horarios, d).map(([a, b]) => `${normalizarHora(a)}–${normalizarHora(b)}`).join(' e ');
  const ordem = [1, 2, 3, 4, 5, 6, 0]; // semana começando na segunda
  const textos = ordem.map(textoDia);
  if (textos.every((t) => t && t === textos[0])) return [`Todos os dias: ${textos[0]}`];

  const linhas = [];
  let i = 0;
  while (i < ordem.length) {
    if (!textos[i]) { i++; continue; }
    let j = i;
    while (j + 1 < ordem.length && textos[j + 1] === textos[i]) j++;
    const dias = i === j ? DIAS_CURTOS[ordem[i]] : `${DIAS_CURTOS[ordem[i]]} a ${DIAS_CURTOS[ordem[j]]}`;
    linhas.push(`${dias}: ${textos[i]}`);
    i = j + 1;
  }
  return linhas;
}

/** Horário de hoje, ex.: "18:00–23:30" ou "Fechado hoje". */
export function horarioDeHoje(restaurante, agora = new Date()) {
  const turnos = turnosDoDia(restaurante?.horarios, partesNoFuso(agora).diaSemana);
  if (!turnos.length) return 'Fechado hoje';
  return turnos.map(([a, b]) => `${normalizarHora(a)}–${normalizarHora(b)}`).join(' e ');
}

/* ---------- Telefone e WhatsApp ---------- */

export const apenasNumeros = (valor) => String(valor ?? '').replace(/\D/g, '');

/** Só os dígitos com DDD (10 ou 11), sem o 55. */
export function normalizarTelefone(valor) {
  let d = apenasNumeros(valor);
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
  return d;
}

/** Celular com 9 dígitos ou fixo com 8, sempre com DDD. */
export function telefoneValido(valor) {
  return /^[1-9][1-9](9\d{8}|[2-8]\d{7})$/.test(normalizarTelefone(valor));
}

/** Máscara enquanto digita: "(48) 99999-9999" */
export function mascararTelefone(valor) {
  const d = normalizarTelefone(valor).slice(0, 11);
  if (!d) return '';
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Link wa.me com a mensagem já escrita. */
export function linkWhatsApp(numero, texto = '') {
  const destino = apenasNumeros(numero);
  return `https://wa.me/${destino}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`;
}

/* ---------- Cores ---------- */

export function hexParaRgb(hex) {
  let h = String(hex || '').replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return [0, 0, 0];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

export const hexValido = (hex) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(hex || ''));

export function hexParaRgba(hex, alfa = 1) {
  const [r, g, b] = hexParaRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alfa})`;
}

function luminancia(hex) {
  const [r, g, b] = hexParaRgb(hex).map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste WCAG entre duas cores (1 a 21). */
export function contraste(corA, corB) {
  const [maior, menor] = [luminancia(corA), luminancia(corB)].sort((x, y) => y - x);
  return (maior + 0.05) / (menor + 0.05);
}

/** Branco ou quase-preto, o que tiver mais contraste sobre a cor de destaque. */
export function corTextoSobre(hex) {
  const escuro = '#1a1714';
  return contraste(hex, '#ffffff') >= contraste(hex, escuro) ? '#ffffff' : escuro;
}

const paraHex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/**
 * Garante contraste AA (4,5:1) do texto sobre a cor de botões e pílulas.
 * Se nem branco nem preto chegam a 4,5, escurece a cor aos poucos até o branco passar.
 * Ex.: #e63323 (vermelho da pizzaria) vira um vermelho um pouco mais fechado.
 */
export function corParaBotao(hex) {
  const melhor = () => Math.max(contraste(cor, '#ffffff'), contraste(cor, '#1a1714'));
  let cor = hexValido(hex) ? hex : '#ff6a1a';
  let rgb = hexParaRgb(cor);
  for (let i = 0; i < 40 && melhor() < 4.5; i++) {
    rgb = rgb.map((v) => v * 0.97);
    cor = paraHex(rgb);
  }
  return cor;
}

/**
 * Aplica a cor do restaurante nas variáveis CSS:
 * --acc-capa (cor original, para capa e decoração), --acc (ajustada para botões),
 * --acc-texto (branco ou preto sobre --acc) e --acc-rgb.
 */
export function aplicarCorDestaque(hex, alvo = document.documentElement) {
  const original = hexValido(hex) ? hex : '#ff6a1a';
  const cor = corParaBotao(original);
  alvo.style.setProperty('--acc-capa', original);
  alvo.style.setProperty('--acc', cor);
  alvo.style.setProperty('--acc-texto', corTextoSobre(cor));
  alvo.style.setProperty('--acc-rgb', hexParaRgb(original).join(', '));
}

/* ---------- Status, modos e pagamentos ---------- */

export const STATUS_CORES = {
  recebido: '#3b82f6',
  em_preparo: '#f59e0b',
  pronto: '#8b5cf6',
  saiu_entrega: '#8b5cf6',
  concluido: '#22c55e',
  recusado: '#ef4444',
  cancelado: '#ef4444',
};
export const STATUS_VALIDOS = Object.keys(STATUS_CORES);
export const STATUS_FINAIS = ['concluido', 'recusado', 'cancelado'];

const TEXTOS_STATUS = {
  recebido: 'Recebido', em_preparo: 'Em preparo', saiu_entrega: 'Saiu para entrega',
  recusado: 'Recusado', cancelado: 'Cancelado',
};

/** Texto do status em português, de acordo com o modo do pedido. */
export function textoStatus(status, modo) {
  if (status === 'pronto') return modo === 'retirada' ? 'Pronto para retirar' : 'Pronto';
  if (status === 'concluido') return { entrega: 'Entregue', retirada: 'Retirado', mesa: 'Servido' }[modo] || 'Concluído';
  return TEXTOS_STATUS[status] || status;
}

/** Etapas da linha do tempo de cada modo. */
export function etapasDoModo(modo) {
  return modo === 'entrega'
    ? ['recebido', 'em_preparo', 'saiu_entrega', 'concluido']
    : ['recebido', 'em_preparo', 'pronto', 'concluido'];
}

/** Próximo status no fluxo normal, ou null se já terminou. */
export function proximoStatus(status, modo) {
  const etapas = etapasDoModo(modo);
  const i = etapas.indexOf(status);
  return i >= 0 && i < etapas.length - 1 ? etapas[i + 1] : null;
}

export const MODOS = { entrega: 'Entrega', retirada: 'Retirada', mesa: 'Mesa' };

/** "caixa" é usado só em pedidos de mesa (pagar no caixa). */
export const PAGAMENTOS = { pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro', caixa: 'Pagar no caixa' };

export function textoPagamento(pagamento, modo) {
  if (pagamento === 'pix') return modo === 'retirada' ? 'Pix (na retirada)' : 'Pix (na entrega)';
  if (pagamento === 'cartao') return modo === 'retirada' ? 'Cartão na retirada' : 'Cartão na entrega';
  return PAGAMENTOS[pagamento] || '—';
}

/** Tempo estimado em texto: "35–50 min" (entrega) ou "20 min" (retirada e mesa). */
export function textoTempoEstimado(restaurante, modo) {
  if (!restaurante) return '';
  if (modo === 'entrega') return `${restaurante.tempo_entrega_min}–${restaurante.tempo_entrega_max} min`;
  return `${restaurante.tempo_retirada} min`;
}

/** 427 -> "#0427" */
export const formatarNumeroPedido = (numero) => `#${String(numero).padStart(4, '0')}`;

/* ---------- Diversos ---------- */

/** Identificador uuid v4 (código de acompanhamento impossível de adivinhar). */
export function gerarId() {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export const clonar = (valor) => (valor === undefined ? undefined : JSON.parse(JSON.stringify(valor)));

/* ---------- localStorage seguro (cai para memória se o navegador bloquear) ---------- */

const memoriaLocal = new Map();

export function lerStorage(chave, padrao = null) {
  try {
    const texto = localStorage.getItem(chave);
    if (texto !== null) return JSON.parse(texto);
  } catch { /* localStorage bloqueado ou dado corrompido */ }
  return memoriaLocal.has(chave) ? clonar(memoriaLocal.get(chave)) : padrao;
}

export function gravarStorage(chave, valor) {
  memoriaLocal.set(chave, clonar(valor));
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
    return true;
  } catch {
    return false; // segue só em memória nesta aba
  }
}

export function removerStorage(chave) {
  memoriaLocal.delete(chave);
  try { localStorage.removeItem(chave); } catch { /* ignora */ }
}

/** Remove todas as chaves que começam com o prefixo (menos as da lista "manter"). */
export function limparStorage(prefixo, manter = []) {
  for (const chave of [...memoriaLocal.keys()]) {
    if (chave.startsWith(prefixo) && !manter.includes(chave)) memoriaLocal.delete(chave);
  }
  try {
    const chaves = [];
    for (let i = 0; i < localStorage.length; i++) chaves.push(localStorage.key(i));
    chaves.filter((c) => c && c.startsWith(prefixo) && !manter.includes(c)).forEach((c) => localStorage.removeItem(c));
  } catch { /* ignora */ }
}
