/**
 * O estado do app num lugar só: o que está na tela (pedido e resultado) e o que está guardado (preços e histórico).
 * O main.js lê e troca estes campos; quem sabe montar e recalcular cada um fica aqui, sem tocar na tela.
 */
import { calcularOrcamento, configParaOPedido } from '../domain/orcamento.js';
import { mesclarComPadrao } from '../domain/precos.js';
import { gerarIdDeOrcamento, normalizarHistorico } from '../domain/historico.js';
import { CHAVES } from '../infra/armazenamento.js';
import * as Pedido from './pedido.js';

/**
 * @typedef {Object} Estado
 * @property {import('../domain/precos.js').Configuracao} config  a tabela de preços de hoje
 * @property {import('../domain/historico.js').RegistroDoHistorico[]} historico
 * @property {import('./pedido.js').PedidoNaTela & {id: string}} pedido  o orçamento que está sendo preenchido
 * @property {import('../domain/orcamento.js').ResultadoDoOrcamento} resultado  conta do pedido com os preços dele
 * @property {import('../domain/documento.js').DocumentoDoOrcamento|null} documento  o que o PDF vai levar
 */

/** Todo orçamento tem código desde o começo, porque ele já vai na mensagem e no link do cliente. */
export function comId(umPedido) {
  return umPedido.id ? umPedido : { ...umPedido, id: gerarIdDeOrcamento() };
}

/** @param {{ler: Function}} armazenamento */
function carregarRascunho(armazenamento) {
  const rascunho = armazenamento.ler(CHAVES.RASCUNHO, null);
  return comId(rascunho ? Pedido.normalizarPedido(rascunho) : Pedido.criarPedidoDeExemplo());
}

/**
 * Lê do aparelho o que estava salvo e calcula o resultado inicial.
 * @param {{ler: Function}} armazenamento
 * @returns {Estado}
 */
export function criarEstado(armazenamento) {
  const config = mesclarComPadrao(armazenamento.ler(CHAVES.CONFIGURACAO, null));
  const historico = normalizarHistorico(armazenamento.ler(CHAVES.HISTORICO, []));
  const pedido = carregarRascunho(armazenamento);
  return { config, historico, pedido, resultado: calcularOrcamento(pedido, config), documento: null };
}

/** Refaz a conta do pedido atual. @param {Estado} estado */
export function recalcular(estado) {
  estado.resultado = calcularOrcamento(estado.pedido, estado.config);
  return estado.resultado;
}

/**
 * Tabela que vale para o pedido atual: a da época do envio, se ele guarda uma, ou a de hoje.
 * @param {Estado} estado
 */
export const configDoPedido = (estado) => configParaOPedido(estado.pedido, estado.config);
