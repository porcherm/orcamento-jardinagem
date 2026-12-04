/**
 * Converte o que o usuário digitou em um número maior que zero.
 * Aceita vírgula como separador decimal ("12,5"). Qualquer valor inválido,
 * negativo ou vazio vira 0, para que o cálculo nunca quebre no meio do caminho.
 *
 * @param {unknown} valor
 * @returns {number}
 */
export function paraNumeroPositivo(valor) {
  if (typeof valor === 'number') {
    return Number.isFinite(valor) && valor > 0 ? valor : 0;
  }
  if (typeof valor !== 'string') return 0;

  const numero = Number.parseFloat(valor.trim().replace(',', '.'));
  return Number.isFinite(numero) && numero > 0 ? numero : 0;
}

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
