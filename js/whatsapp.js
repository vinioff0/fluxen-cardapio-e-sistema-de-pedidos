// Mensagem do pedido para o WhatsApp do restaurante (formatação do WhatsApp: *negrito*).
// Usada na tela de pedido enviado; o painel pode reaproveitar.

import { formatarMoeda, formatarNumeroPedido, textoPagamento, mascararTelefone, MODOS } from './utils.js';
import { resumirOpcoes } from './precos.js';

/**
 * resumo: o que a API devolve em acompanharPedido (preços recalculados pelo servidor).
 * cliente: dados que o próprio cliente digitou { nome, telefone, endereco }.
 */
export function mensagemDoPedido({ resumo, restauranteNome, cliente = {}, linkAcompanhamento = '' }) {
  const linhas = [];
  linhas.push(`*Novo pedido ${formatarNumeroPedido(resumo.numero)} · ${restauranteNome}*`);
  linhas.push(resumo.modo === 'mesa' ? `*Mesa ${resumo.mesa}*` : `*${MODOS[resumo.modo]}*`);
  linhas.push('');

  for (const item of resumo.itens || []) {
    const total = item.preco_unitario_centavos * item.quantidade;
    linhas.push(`${item.quantidade}x ${item.nome_produto} — ${formatarMoeda(total)}`);
    const opcoes = resumirOpcoes(item.opcoes || []);
    if (opcoes) linhas.push(`   ${opcoes}`);
    if (item.observacao) linhas.push(`   Obs.: ${item.observacao}`);
  }
  linhas.push('');

  linhas.push(`Subtotal: ${formatarMoeda(resumo.subtotal_centavos)}`);
  if (resumo.modo === 'entrega') {
    linhas.push(`Entrega${resumo.bairro ? ` (${resumo.bairro})` : ''}: ${formatarMoeda(resumo.taxa_entrega_centavos)}`);
  }
  linhas.push(`*Total: ${formatarMoeda(resumo.total_centavos)}*`);
  linhas.push('');

  if (resumo.modo === 'entrega' && cliente.endereco) {
    const e = cliente.endereco;
    let texto = `Endereço: ${e.rua}, ${e.numero}`;
    if (e.complemento) texto += ` (${e.complemento})`;
    texto += ` – ${resumo.bairro || e.bairro || ''}`;
    linhas.push(texto);
    if (e.referencia) linhas.push(`Referência: ${e.referencia}`);
  }

  let pagamento = `Pagamento: ${textoPagamento(resumo.pagamento, resumo.modo)}`;
  if (resumo.pagamento === 'dinheiro') {
    pagamento += resumo.troco_para_centavos ? ` (troco para ${formatarMoeda(resumo.troco_para_centavos)})` : ' (sem troco)';
  }
  linhas.push(pagamento);

  const telefone = cliente.telefone ? ` · ${mascararTelefone(cliente.telefone)}` : '';
  linhas.push(`Cliente: ${cliente.nome || resumo.cliente_nome}${telefone}`);
  if (resumo.observacao) linhas.push(`Observação: ${resumo.observacao}`);
  if (linkAcompanhamento) {
    linhas.push('');
    linhas.push(`Acompanhar: ${linkAcompanhamento}`);
  }
  return linhas.join('\n');
}

/** Mensagem curta para falar com o restaurante sobre um pedido já feito. */
export function mensagemSobrePedido(resumo) {
  return `Olá! Sobre o meu pedido ${formatarNumeroPedido(resumo.numero)} (${resumo.cliente_nome}):`;
}
