/**
 * Converte o que o usuário digitou em um número maior que zero.
 * Aceita o jeito brasileiro e o com ponto: "12,5", "12.5", "1.234,56", "1.234.567", "R$ 20", "12 m".
 * - Com vírgula: a vírgula é o decimal e os pontos são separador de milhar.
 * - Sem vírgula e com um ponto só: o ponto é o decimal ("12.5"). Com vários pontos: milhar.
 * Qualquer valor inválido, negativo ou vazio vira 0, para que o cálculo nunca quebre no meio do caminho.
 *
 * @param {unknown} valor
 * @returns {number}
 */
export function paraNumeroPositivo(valor) {
  if (typeof valor === 'number') {
    return Number.isFinite(valor) && valor > 0 ? valor : 0;
  }
  if (typeof valor !== 'string') return 0;

  const numero = Number(normalizarSeparadores(valor));
  return Number.isFinite(numero) && numero > 0 ? numero : 0;
}

/** "R$ 1.234,56" → "1234.56"; devolve '' se sobrar algo que não é número. */
function normalizarSeparadores(texto) {
  const limpo = texto.replace(/r\$|m²|m2|m\b|\s/gi, '');
  if (!/^-?[\d.,]+$/.test(limpo)) return '';
  if (limpo.includes(',')) return limpo.replaceAll('.', '').replace(',', '.');
  const pontos = limpo.split('.').length - 1;
  return pontos > 1 ? limpo.replaceAll('.', '') : limpo;
}

/**
 * Número para mostrar dentro de um campo, no jeito brasileiro e sem separador de milhar: 1.5 → "1,5".
 *
 * @param {number} valor
 * @returns {string}
 */
export const numeroParaCampo = (valor) => String(valor).replace('.', ',');

/**
 * Igual a {@link paraNumeroPositivo}, mas descarta a parte decimal.
 * Usado para quantidades (ex.: número de plantas).
 *
 * @param {unknown} valor
 * @returns {number}
 */
export function paraInteiroNaoNegativo(valor) {
  return Math.floor(paraNumeroPositivo(valor));
}

/**
 * Arredonda para centavos, evitando resíduos como 144.79999999.
 *
 * @param {number} valor
 * @returns {number}
 */
export function arredondarCentavos(valor) {
  return Math.round(valor * 100) / 100;
}
