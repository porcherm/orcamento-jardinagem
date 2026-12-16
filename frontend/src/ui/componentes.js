/**
 * Funções que transformam dados em HTML.
 * São puras (não tocam no DOM), por isso dá pra testar no Node.
 * Todo texto variável passa por `escaparHtml`.
 */
import { FORMAS } from '../domain/formas.js';
import { DIFICULDADES, cobraPorArea, cobraPorMetro, rotuloDaUnidade } from '../domain/precos.js';
import { quantidadeDoServico } from '../domain/orcamento.js';
import { formatarMoeda, formatarNumero } from '../shared/formatacao.js';
import { escaparHtml } from './html.js';
import { numeroParaCampo } from '../shared/numeros.js';

/**
 * @param {import('../app/pedido.js').PedidoNaTela} pedido
 * @returns {string}
 */
export function renderizarPartes(pedido) {
  const podeRemover = pedido.partes.length > 1;

  return pedido.partes
    .map((parte, indice) => {
      const forma = FORMAS[parte.forma];
      const botoesDeForma = Object.entries(FORMAS)
        .map(
          ([id, { nome }]) =>
            `<button type="button" data-acao="trocar-forma" data-parte="${indice}" data-forma="${id}" aria-pressed="${id === parte.forma}">${nome}</button>`,
        )
        .join('');
      const campos = forma.campos
        .map(
          (rotulo, posicao) => `<div>
            <label for="medida-${indice}-${posicao}">${rotulo}</label>
            <input id="medida-${indice}-${posicao}" type="text" inputmode="decimal" autocomplete="off"
              data-parte="${indice}" data-posicao="${posicao}" value="${escaparHtml(parte.medidas[posicao] ?? '')}">
          </div>`,
        )
        .join('');
      const botaoRemover = podeRemover
        ? `<button type="button" class="del" data-acao="remover-parte" data-parte="${indice}" aria-label="Remover parte ${indice + 1}">×</button>`
        : '';

      return `<div class="area${indice === pedido.parteAtiva ? ' on' : ''}" data-acao="selecionar-parte" data-parte="${indice}">
        <div class="area-h"><b>Parte ${indice + 1}</b><span style="flex:1"></span><b class="am" data-area-da-parte="${indice}"></b>${botaoRemover}</div>
        <div class="shapes">${botoesDeForma}</div>
        <div class="row">${campos}</div>
      </div>`;
    })
    .join('');
}

/**
 * @param {import('../domain/precos.js').Configuracao} config
 * @param {import('../app/pedido.js').PedidoNaTela} pedido
 * @returns {string}
 */
export function renderizarServicos(config, pedido) {
  return config.servicos
    .map((servico) => {
      const id = escaparHtml(servico.id);
      const marcado = pedido.servicosSelecionados.includes(servico.id);
      const opcao = `<label class="chk">
        <input type="checkbox" data-servico="${id}" ${marcado ? 'checked' : ''}>
        <span>${escaparHtml(servico.nome)}</span>
        <em>${formatarMoeda(servico.preco)}${rotuloDaUnidade(servico)}</em>
      </label>`;
      if (!marcado || cobraPorArea(servico)) return opcao;

      if (cobraPorMetro(servico)) {
        return `${opcao}<div class="qt">
        <label for="quantidade-${id}">Quantos metros? <small>(${escaparHtml(servico.nome)})</small></label>
        <div class="contador">
          <input id="quantidade-${id}" type="text" inputmode="decimal" autocomplete="off" placeholder="0" data-quantidade="${id}"
            value="${escaparHtml(pedido.quantidades[servico.id] ?? '')}">
        </div>
      </div>`;
      }

      return `${opcao}<div class="qt">
        <label for="quantidade-${id}">Quantas plantas? <small>(${escaparHtml(servico.nome)})</small></label>
        <div class="contador">
          <button type="button" data-ajustar-quantidade="${id}" data-diferenca="-1" aria-label="Uma planta a menos">−</button>
          <input id="quantidade-${id}" type="number" inputmode="numeric" min="0" step="1" data-quantidade="${id}"
            value="${escaparHtml(pedido.quantidades[servico.id] ?? quantidadeDoServico(pedido, servico.id))}">
          <button type="button" data-ajustar-quantidade="${id}" data-diferenca="1" aria-label="Uma planta a mais">+</button>
        </div>
      </div>`;
    })
    .join('');
}

/**
 * @param {import('../domain/precos.js').Configuracao} config
 * @param {import('../app/pedido.js').PedidoNaTela} pedido
 * @returns {string}
 */
export function renderizarDificuldades(config, pedido) {
  return DIFICULDADES.map(({ id, nome, descricao }) => {
    const fator = config.fatores[id];
    const detalhe = fator > 1 ? `${descricao} ×${formatarNumero(fator)}` : descricao;
    return `<label><input type="radio" name="dificuldade" value="${id}" ${pedido.dificuldade === id ? 'checked' : ''}>
      <span>${nome}<small>${detalhe}</small></span></label>`;
  }).join('');
}

/** @param {import('../domain/precos.js').Configuracao} config @returns {string} */
export function renderizarTabelaDePrecos(config) {
  return config.servicos
    .map(
      (servico, indice) => `<tr>
      <td><input type="text" data-nome-do-servico="${indice}" value="${escaparHtml(servico.nome)}" aria-label="Nome do serviço"></td>
      <td><input type="text" inputmode="decimal" autocomplete="off" data-preco-do-servico="${indice}" value="${numeroParaCampo(servico.preco)}" aria-label="Preço de ${escaparHtml(servico.nome)}"> <small>${rotuloDaUnidade(servico)}</small></td>
    </tr>`,
    )
    .join('');
}

/** @param {import('../domain/orcamento.js').ResultadoDoOrcamento} resultado @returns {string} */
export function renderizarDetalhamento(resultado) {
  const linhas = resultado.itens.map((item) => {
    const fator = item.fator && item.fator > 1 ? ` (×${formatarNumero(item.fator)})` : '';
    return [item.descricao + fator, item.aCombinar ? 'a combinar' : formatarMoeda(item.valor)];
  });
  if (!resultado.itens.some((item) => item.tipo === 'servico' || item.tipo === 'material')) {
    linhas.push(['Escolha pelo menos um serviço', '—']);
  }
  return linhas
    .map(([descricao, valor]) => `<tr><td>${escaparHtml(descricao)}</td><td>${escaparHtml(valor)}</td></tr>`)
    .join('');
}

export { renderizarHistorico } from './componentes-salvos.js';
