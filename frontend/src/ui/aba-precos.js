/**
 * Aba Preços: tabela de preços, valor mínimo e fatores de dificuldade.
 * A configuração mora no main.js; aqui só se mostra nos campos e se avisa quando algo muda.
 */
import { numeroParaCampo, paraNumeroPositivo } from '../shared/numeros.js';
import { renderizarTabelaDePrecos } from './componentes.js';
import { renderizarPrecosDoCatalogo } from './componentes-catalogo.js';

/**
 * @typedef {import('../domain/precos.js').Configuracao} Configuracao
 * @param {import('./tela.js').Tela} tela
 * @param {{obterConfig: () => Configuracao, aoMudarPrecos: () => void, mostrarCompra: () => boolean}} dependencias
 *   mostrarCompra: só o Cristiano vê os preços de compra
 */
export function criarAbaPrecos(tela, { obterConfig, aoMudarPrecos, mostrarCompra }) {
  /** Os dois quadros de preços do catálogo: venda (`preco`) e compra (`custo`). */
  function ligarPrecosDoCatalogo(quadro, propriedade, atributo) {
    quadro.addEventListener('input', (evento) => {
      const campo = /** @type {HTMLInputElement} */ (evento.target);
      const item = obterConfig().catalogo.find((umItem) => umItem.id === campo.dataset[atributo]);
      if (!item) return;
      item[propriedade] = campo.value.trim() === '' ? null : paraNumeroPositivo(campo.value);
      // Atualiza o "X de Y com preço" da categoria sem redesenhar (o cursor não pula).
      const daCategoria = obterConfig().catalogo.filter((outro) => outro.categoria === item.categoria);
      const contagem = campo.closest('details')?.querySelector('summary span');
      if (contagem) {
        const comPreco = daCategoria.filter((outro) => outro[propriedade] !== null).length;
        contagem.textContent = `${comPreco} de ${daCategoria.length} com preço`;
      }
      aoMudarPrecos();
    });
  }

  function desenhar() {
    const config = obterConfig();
    tela.blocoDeCompra.hidden = !mostrarCompra();
    tela.precosDeCompra.innerHTML = mostrarCompra() ? renderizarPrecosDoCatalogo(config.catalogo, 'custo') : '';
    tela.valorMinimo.value = numeroParaCampo(config.valorMinimo);
    tela.fatores.forEach((campo) => {
      campo.value = numeroParaCampo(config.fatores[campo.dataset.fator ?? ''] ?? 1);
    });
    tela.tabelaPrecos.innerHTML = renderizarTabelaDePrecos(config);
    tela.precosCatalogo.innerHTML = renderizarPrecosDoCatalogo(config.catalogo);
  }

  tela.tabelaPrecos.addEventListener('input', (evento) => {
    const campo = /** @type {HTMLInputElement} */ (evento.target);
    const { nomeDoServico, precoDoServico } = campo.dataset;
    const { servicos } = obterConfig();
    if (nomeDoServico !== undefined) servicos[Number(nomeDoServico)].nome = campo.value;
    if (precoDoServico !== undefined) servicos[Number(precoDoServico)].preco = paraNumeroPositivo(campo.value);
    aoMudarPrecos();
  });
  ligarPrecosDoCatalogo(tela.precosCatalogo, 'preco', 'precoDoItem');
  ligarPrecosDoCatalogo(tela.precosDeCompra, 'custo', 'custoDoItem');
  tela.valorMinimo.addEventListener('input', () => {
    obterConfig().valorMinimo = paraNumeroPositivo(tela.valorMinimo.value);
    aoMudarPrecos();
  });
  tela.fatores.forEach((campo) => {
    campo.addEventListener('input', () => {
      const { fator } = campo.dataset;
      if (!fator) return;
      obterConfig().fatores[fator] = Math.max(1, paraNumeroPositivo(campo.value));
      aoMudarPrecos();
    });
  });
  return { desenhar };
}
