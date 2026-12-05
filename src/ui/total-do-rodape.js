/**
 * Total do rodapé (#barra-valor): digitando, troca direto; ao voltar para a aba Orçamento,
 * conta a partir do valor que a pessoa tinha visto antes de sair.
 */
import { ABAS } from '../app/navegacao.js';
import { formatarMoeda } from '../shared/formatacao.js';
import { animarNumero, mostrarNumero } from './animar-numero.js';

/**
 * @param {Element} elemento
 * @param {() => void} aoAbrirRendimentos  os números daquela aba também contam quando ela aparece
 */
export function criarTotalDoRodape(elemento, aoAbrirRendimentos) {
  let total = 0;
  let visto = 0;

  return {
    /** @param {number} valor */
    mostrar(valor) {
      total = valor;
      mostrarNumero(elemento, valor, formatarMoeda);
    },
    /** @param {string} anterior @param {string} nova */
    aoTrocarDeAba(anterior, nova) {
      if (anterior === ABAS.ORCAMENTO) visto = total;
      if (nova === ABAS.ORCAMENTO) animarNumero(elemento, total, formatarMoeda, { de: visto });
      if (nova === ABAS.RENDIMENTOS) aoAbrirRendimentos();
    },
  };
}
