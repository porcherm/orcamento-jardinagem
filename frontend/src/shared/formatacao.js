const formatadorDeMoeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const formatadorDeNumero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const formatadorDeData = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

/** @param {number} valor @returns {string} ex.: "R$ 144,80" */
export const formatarMoeda = (valor) => formatadorDeMoeda.format(valor);

/** @param {number} valor @returns {string} ex.: "12,5" */
export const formatarNumero = (valor) => formatadorDeNumero.format(valor);

/** @param {number} timestamp @returns {string} ex.: "03/12/2026, 14:30" */
export const formatarDataHora = (timestamp) => formatadorDeData.format(new Date(timestamp));

/**
 * Plural simples em português: "1 planta", "3 plantas".
 *
 * @param {number} quantidade
 * @param {string} unidade
 * @returns {string}
 */
export function descreverQuantidade(quantidade, unidade) {
  return `${quantidade} ${unidade}${quantidade === 1 ? '' : 's'}`;
}
