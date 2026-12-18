/**
 * Regras para juntar o que está no aparelho com o que está na nuvem.
 *
 * O aparelho é a cópia de trabalho. Cada mudança local fica anotada como "pendente"
 * até a nuvem confirmar; no que não está pendente, a nuvem manda.
 */
import { LIMITE_DE_COMPROMISSOS, ordenarCompromissos } from './agenda.js';
import { LIMITE_DO_HISTORICO } from './historico.js';

/**
 * @typedef {import('./historico.js').RegistroDoHistorico} Registro
 * @typedef {Object} Pendentes
 * @property {boolean} iniciado  se o que já existia no aparelho foi marcado para enviar
 * @property {number} versao     contador das mudanças
 * @property {Record<string, number>} orcamentos  id → versão que falta confirmar
 * @property {Record<string, number>} compromissos  id → versão que falta confirmar (agenda)
 * @property {number} config     versão que falta confirmar (0 = nada)
 */

/** @param {any} salvo @returns {Pendentes} */
export const normalizarPendentes = (salvo) => ({
  iniciado: salvo?.iniciado === true,
  versao: Number(salvo?.versao) || 0,
  orcamentos: { ...salvo?.orcamentos },
  compromissos: { ...salvo?.compromissos },
  config: Number(salvo?.config) || 0,
});

/** Texto igual para valores iguais, não importa a ordem das chaves. */
function comoTexto(valor) {
  return JSON.stringify(valor, (_chave, item) =>
    item && typeof item === 'object' && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort()) : item,
  );
}

export const saoIguais = (um, outro) => comoTexto(um) === comoTexto(outro);

/**
 * @param {{id: string}[]} antes
 * @param {{id: string}[]} depois
 * @returns {string[]} ids criados, alterados ou apagados
 */
export function idsAlterados(antes, depois) {
  const anteriores = new Map(antes.map((item) => [item.id, item]));
  const atuais = new Set(depois.map((item) => item.id));
  return [
    ...depois.filter((item) => !saoIguais(item, anteriores.get(item.id) ?? null)).map((item) => item.id),
    ...antes.filter((item) => !atuais.has(item.id)).map((item) => item.id),
  ];
}

/**
 * @param {Pendentes} pendentes
 * @param {string[]} ids
 * @returns {Pendentes}
 */
export function marcarOrcamentos(pendentes, ids) {
  let { versao } = pendentes;
  const orcamentos = { ...pendentes.orcamentos };
  ids.forEach((id) => (orcamentos[id] = ++versao));
  return { ...pendentes, versao, orcamentos };
}

/**
 * Os compromissos da agenda seguem a mesma regra dos orçamentos, cada um com a sua versão.
 * @param {Pendentes} pendentes
 * @param {string[]} ids
 * @returns {Pendentes}
 */
export function marcarCompromissos(pendentes, ids) {
  let { versao } = pendentes;
  const compromissos = { ...pendentes.compromissos };
  ids.forEach((id) => (compromissos[id] = ++versao));
  return { ...pendentes, versao, compromissos };
}

/** Só tira da lista se ninguém mudou de novo enquanto a nuvem respondia. */
export function confirmarCompromisso(pendentes, id, versao) {
  if (pendentes.compromissos[id] !== versao) return pendentes;
  const compromissos = { ...pendentes.compromissos };
  delete compromissos[id];
  return { ...pendentes, compromissos };
}

/**
 * Lista da agenda que o aparelho deve passar a mostrar: o pendente do aparelho prevalece, no resto a nuvem manda.
 * @param {import('./agenda.js').Compromisso[]} local
 * @param {import('./agenda.js').Compromisso[]} remoto
 * @param {Pendentes} pendentes
 */
export function mesclarCompromissos(local, remoto, pendentes) {
  const estaPendente = (item) => item.id in pendentes.compromissos;
  return ordenarCompromissos([...local.filter(estaPendente), ...remoto.filter((item) => !estaPendente(item))]).slice(
    0,
    LIMITE_DE_COMPROMISSOS,
  );
}

/** @param {Pendentes} pendentes */
export const marcarConfig = (pendentes) => ({
  ...pendentes,
  versao: pendentes.versao + 1,
  config: pendentes.versao + 1,
});

/** Só tira da lista se ninguém mudou de novo enquanto a nuvem respondia. */
export function confirmarOrcamento(pendentes, id, versao) {
  if (pendentes.orcamentos[id] !== versao) return pendentes;
  const orcamentos = { ...pendentes.orcamentos };
  delete orcamentos[id];
  return { ...pendentes, orcamentos };
}

export const confirmarConfig = (pendentes, versao) =>
  pendentes.config === versao ? { ...pendentes, config: 0 } : pendentes;

/**
 * Lista que o aparelho deve passar a mostrar, dos salvos mais recentes para os mais antigos.
 *
 * @param {Registro[]} local
 * @param {Registro[]} remoto
 * @param {Pendentes} pendentes
 * @returns {Registro[]}
 */
export function mesclarHistorico(local, remoto, pendentes) {
  const estaPendente = (item) => item.id in pendentes.orcamentos;
  return [...local.filter(estaPendente), ...remoto.filter((item) => !estaPendente(item))]
    .sort((um, outro) => outro.salvoEm - um.salvoEm)
    .slice(0, LIMITE_DO_HISTORICO);
}
