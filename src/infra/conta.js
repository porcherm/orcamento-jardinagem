/**
 * Separa os dados do aparelho por conta. A primeira conta que entra fica com o que
 * já estava salvo; cada conta seguinte tem o seu próprio espaço. Nada é apagado.
 */
import { criarArmazenamento } from './armazenamento.js';

/** Fora de qualquer conta: quem é a primeira (dono) e quem está usando agora. */
const geral = (storage) => criarArmazenamento(storage);

/** @param {Pick<Storage, 'getItem'|'setItem'>} [storage] */
export function prefixoDaConta(storage) {
  const dono = geral(storage).ler('dono', null);
  const conta = geral(storage).ler('conta', null);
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
