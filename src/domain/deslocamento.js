import { arredondarCentavos } from '../shared/numeros.js';

/** Quanto se cobra por quilômetro rodado entre o local de partida e o de chegada. */
export const PRECO_POR_KM = 5;

/**
 * Metros da rota em quilômetros, com uma casa decimal (12.437 m → 12,4 km).
 *
 * @param {number} metros
 * @returns {number}
 */
export const metrosParaKm = (metros) => (Number.isFinite(metros) && metros > 0 ? Math.round(metros / 100) / 10 : 0);

/**
 * Valor do deslocamento: quilômetros × preço por km.
 *
 * @param {number} km
 * @returns {number}
 */
export const valorDoDeslocamento = (km) => arredondarCentavos(km > 0 ? km * PRECO_POR_KM : 0);
