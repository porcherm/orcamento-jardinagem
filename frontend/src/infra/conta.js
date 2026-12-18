/**
 * Separa os dados do aparelho por conta. A primeira conta que entra fica com o que
 * já estava salvo; cada conta seguinte tem o seu próprio espaço. O visitante tem um
 * espaço à parte e nunca vira dono. Nada é apagado.
 */
import { criarArmazenamento } from './armazenamento.js';

/** Fora de qualquer conta: quem é a primeira (dono) e quem está usando agora. */
const geral = (storage) => criarArmazenamento(storage);

const VISITANTE = 'visitante';

/** @typedef {'cristiano'|'visitante'|null} Perfil */

/**
 * Quem está com o app aberto. null: mostrar a tela inicial.
 * @param {Pick<Storage, 'getItem'|'setItem'>} [storage]
 * @returns {Perfil}
 */
export const lerPerfil = (storage) => /** @type {Perfil} */ (geral(storage).ler('perfil', null));

/**
 * Lucro e preços de compra são só do Cristiano: o visitante não vê.
 * @param {Pick<Storage, 'getItem'|'setItem'>} [storage]
 */
export const ehCristiano = (storage) => lerPerfil(storage) === 'cristiano';

/**
 * @param {Perfil} perfil
 * @param {Pick<Storage, 'getItem'|'setItem'>} [storage]
 */
export const gravarPerfil = (perfil, storage) => geral(storage).gravar('perfil', perfil);

/** @param {Pick<Storage, 'getItem'|'setItem'>} [storage] */
export function prefixoDaConta(storage) {
  const dono = geral(storage).ler('dono', null);
  const conta = geral(storage).ler('conta', null);
  if (conta === VISITANTE) return `${VISITANTE}:`;
  return conta && dono && conta !== dono ? `${conta}:` : '';
}

/**
 * @param {string} uid
 * @param {Pick<Storage, 'getItem'|'setItem'>} [storage]
 * @returns {boolean} true se o app precisa recarregar para ler os dados desta conta
 */
export function escolherConta(uid, storage) {
  const anterior = prefixoDaConta(storage);
  if (!geral(storage).ler('dono', null)) geral(storage).gravar('dono', uid);
  geral(storage).gravar('conta', uid);
  return prefixoDaConta(storage) !== anterior;
}

/**
 * @param {Pick<Storage, 'getItem'|'setItem'>} [storage]
 * @returns {boolean} true se o app precisa recarregar para ler os dados do visitante
 */
export function escolherVisitante(storage) {
  const anterior = prefixoDaConta(storage);
  geral(storage).gravar('conta', VISITANTE);
  return prefixoDaConta(storage) !== anterior;
}
