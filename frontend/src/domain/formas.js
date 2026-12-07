import { paraNumeroPositivo } from '../shared/numeros.js';

/**
 * @typedef {Object} Forma
 * @property {string} nome          Nome mostrado na tela.
 * @property {string[]} campos      Rótulos das medidas, na ordem em que são digitadas.
 * @property {(medidas: number[]) => number} calcularArea  Área em m².
 */

/**
 * Formatos de terreno suportados.
 * Para adicionar um novo formato, basta criar uma entrada aqui
 * (e o desenho correspondente em `ui/desenho-terreno.js`).
 *
 * @type {Readonly<Record<string, Forma>>}
 */
export const FORMAS = Object.freeze({
  retangulo: {
    nome: 'Retângulo',
    campos: ['Comprimento (m)', 'Largura (m)'],
    calcularArea: ([comprimento, largura]) => comprimento * largura,
  },
  triangulo: {
    nome: 'Triângulo',
    campos: ['Base (m)', 'Altura (m)'],
    calcularArea: ([base, altura]) => (base * altura) / 2,
  },
  trapezio: {
    nome: 'Trapézio',
    campos: ['Lado maior (m)', 'Lado menor (m)', 'Altura (m)'],
    calcularArea: ([ladoMaior, ladoMenor, altura]) => ((ladoMaior + ladoMenor) / 2) * altura,
  },
  circulo: {
    nome: 'Círculo',
    campos: ['Diâmetro (m)'],
    calcularArea: ([diametro]) => Math.PI * (diametro / 2) ** 2,
  },
});

export const FORMA_PADRAO = 'retangulo';

/**
 * @typedef {Object} ParteDoTerreno
 * @property {keyof typeof FORMAS} forma
 * @property {Array<string|number>} medidas  Valores como foram digitados.
 */

/**
 * @param {string} idDaForma
 * @returns {Forma}
 */
export function obterForma(idDaForma) {
  const forma = FORMAS[idDaForma];
  if (!forma) throw new Error(`Forma de terreno desconhecida: "${idDaForma}"`);
  return forma;
}

/**
 * Medidas da parte convertidas em números, uma para cada campo da forma.
 * Campos vazios ou inválidos viram 0.
 *
 * @param {ParteDoTerreno} parte
 * @returns {number[]}
 */
export function medidasNumericas(parte) {
  return obterForma(parte.forma).campos.map((_, posicao) => paraNumeroPositivo(parte.medidas[posicao]));
}

/** @param {ParteDoTerreno} parte @returns {number} área em m² */
export function calcularAreaDaParte(parte) {
  return obterForma(parte.forma).calcularArea(medidasNumericas(parte));
}

/** @param {ParteDoTerreno[]} partes @returns {number} área somada em m² */
export function calcularAreaTotal(partes) {
  return partes.reduce((total, parte) => total + calcularAreaDaParte(parte), 0);
}
