/**
 * Aba Preços: tabela de preços, valor mínimo e fatores de dificuldade.
 * A configuração mora no main.js; aqui só se mostra nos campos e se avisa quando algo muda.
 */
import { criarConfigPadrao } from '../domain/precos.js';
import { numeroParaCampo, paraNumeroPositivo } from '../shared/numeros.js';
import { renderizarTabelaDePrecos } from './componentes.js';
import { renderizarPrecosDoCatalogo } from './componentes-catalogo.js';

/**
 * @typedef {import('../domain/precos.js').Configuracao} Configuracao
 * @param {import('./tela.js').Tela} tela
 * @param {{obterConfig: () => Configuracao, trocarConfig: (config: Configuracao) => void,
 *   aoMudarPrecos: () => void}} dependencias
 */
export function criarAbaPrecos(tela, { obterConfig, trocarConfig, aoMudarPrecos }) {
  function desenhar() {
    const config = obterConfig();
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
  tela.precosCatalogo.addEventListener('input', (evento) => {
    const campo = /** @type {HTMLInputElement} */ (evento.target);
    const item = obterConfig().catalogo.find((umItem) => umItem.id === campo.dataset.precoDoItem);
    if (!item) return;
    item.preco = campo.value.trim() === '' ? null : paraNumeroPositivo(campo.value);
    // Atualiza o "X de Y com preço" da categoria sem redesenhar (o cursor não pula).
    const daCategoria = obterConfig().catalogo.filter((outro) => outro.categoria === item.categoria);
    const contagem = campo.closest('details')?.querySelector('summary span');
    if (contagem) {
      contagem.textContent = `${daCategoria.filter((outro) => outro.preco !== null).length} de ${daCategoria.length} com preço`;
    }
    aoMudarPrecos();
  });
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
  tela.restaurarPrecos.addEventListener('click', () => {
    // Os preços do catálogo não têm "exemplo": são do Cristiano e ficam.
    const { contato, catalogo } = obterConfig();
    trocarConfig({ ...criarConfigPadrao(), contato, catalogo });
    desenhar();
    aoMudarPrecos();
  });

  return { desenhar };
}
