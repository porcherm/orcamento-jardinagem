/**
 * Os compromissos da agenda no aparelho: lê e grava no armazenamento e avisa quando a pessoa muda algo
 * (para a sincronização mandar à nuvem). Mudança que veio da nuvem entra por `aplicar`, sem avisar de volta.
 */
import { normalizarCompromissos } from '../domain/agenda.js';
import { CHAVES } from '../infra/armazenamento.js';

/**
 * @typedef {import('../domain/agenda.js').Compromisso} Compromisso
 * @param {{armazenamento: {ler: Function, gravar: Function},
 *   aoMudar: (antes: Compromisso[], depois: Compromisso[]) => void,
 *   aoRedesenhar: () => void}} dependencias
 */
export function criarDadosDaAgenda({ armazenamento, aoMudar, aoRedesenhar }) {
  /** @type {Compromisso[]} */
  let compromissos = normalizarCompromissos(armazenamento.ler(CHAVES.COMPROMISSOS, []));

  /** @param {Compromisso[]} lista */
  function trocar(lista) {
    compromissos = lista;
    armazenamento.gravar(CHAVES.COMPROMISSOS, compromissos);
    aoRedesenhar();
  }

  return {
    obter: () => compromissos,
    /** Mudança feita pela pessoa: grava no aparelho e manda para a nuvem. */
    gravar(/** @type {Compromisso[]} */ lista) {
      const antes = compromissos;
      trocar(lista);
      aoMudar(antes, compromissos);
    },
    /** Lista que chegou da nuvem. */
    aplicar: trocar,
  };
}
