/**
 * Aba Preços: tabela de preços, valor mínimo, fatores de dificuldade, telefone e Pix.
 * A configuração mora no main.js; aqui só se mostra nos campos e se avisa quando algo muda.
 */
import { criarConfigPadrao } from '../domain/precos.js';
import { numeroParaCampo, paraNumeroPositivo } from '../shared/numeros.js';
import { renderizarTabelaDePrecos } from './componentes.js';

/**
 * @typedef {import('../domain/precos.js').Configuracao} Configuracao
 * @param {import('./tela.js').Tela} tela
 * @param {{obterConfig: () => Configuracao, trocarConfig: (config: Configuracao) => void,
 *   aoMudarContato: () => void, aoMudarPrecos: () => void}} dependencias
 */
export function criarAbaPrecos(tela, { obterConfig, trocarConfig, aoMudarContato, aoMudarPrecos }) {
  function desenhar() {
    const config = obterConfig();
    tela.telefone.value = config.contato.telefone;
    tela.pix.value = config.contato.pix;
    tela.valorMinimo.value = numeroParaCampo(config.valorMinimo);
    tela.fatores.forEach((campo) => {
      campo.value = numeroParaCampo(config.fatores[campo.dataset.fator ?? ''] ?? 1);
    });
    tela.tabelaPrecos.innerHTML = renderizarTabelaDePrecos(config);
  }

  for (const chave of /** @type {const} */ (['telefone', 'pix'])) {
    tela[chave].addEventListener('input', () => {
      obterConfig().contato[chave] = tela[chave].value.trim();
      aoMudarContato();
    });
  }
  tela.tabelaPrecos.addEventListener('input', (evento) => {
    const campo = /** @type {HTMLInputElement} */ (evento.target);
    const { nomeDoServico, precoDoServico } = campo.dataset;
    const { servicos } = obterConfig();
    if (nomeDoServico !== undefined) servicos[Number(nomeDoServico)].nome = campo.value;
    if (precoDoServico !== undefined) servicos[Number(precoDoServico)].preco = paraNumeroPositivo(campo.value);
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
    trocarConfig({ ...criarConfigPadrao(), contato: obterConfig().contato });
    desenhar();
    aoMudarPrecos();
  });

  return { desenhar };
}
