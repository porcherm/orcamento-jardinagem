/**
 * Eventos do passo Terreno: medidas, formato e partes.
 */
import * as Pedido from '../app/pedido.js';

/**
 * @param {import('./tela.js').Tela} tela
 * @param {{obterPedido: () => any, alterarPedido: (pedido: any) => void,
 *   substituirPedido: (pedido: any) => void}} dependencias
 */
export function registrarEventosDoTerreno(tela, { obterPedido, alterarPedido, substituirPedido }) {
  tela.partes.addEventListener('input', (evento) => {
    const target = /** @type {HTMLInputElement} */ (evento.target);
    if (target.dataset.posicao === undefined) return;
    alterarPedido(
      Pedido.alterarMedida(obterPedido(), Number(target.dataset.parte), Number(target.dataset.posicao), target.value),
    );
  });
  tela.partes.addEventListener('click', (evento) => {
    const target = /** @type {HTMLElement} */ (evento.target);
    const elemento = /** @type {HTMLElement|null} */ (target.closest('[data-acao]'));
    if (!elemento) return;
    const { acao = '', forma, parte } = elemento.dataset;
    const indice = Number(parte);
    /** @type {Record<string, () => void>} */
    const acoes = {
      'trocar-forma': () => forma && substituirPedido(Pedido.trocarForma(obterPedido(), indice, forma)),
      'remover-parte': () => substituirPedido(Pedido.removerParte(obterPedido(), indice)),
      'selecionar-parte': () => {
        if (obterPedido().parteAtiva !== indice) alterarPedido(Pedido.selecionarParte(obterPedido(), indice));
      },
    };
    acoes[acao]?.();
  });
  tela.adicionarParte.addEventListener('click', () => {
    substituirPedido(Pedido.adicionarParte(obterPedido()));
    document.getElementById(`medida-${obterPedido().parteAtiva}-0`)?.focus();
  });
}
