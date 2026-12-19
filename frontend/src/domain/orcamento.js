import { calcularAreaTotal } from './formas.js';
import { cobraPorArea, cobraPorMetro, fatorDaDificuldade } from './precos.js';
import { arredondarCentavos, paraInteiroNaoNegativo, paraNumeroPositivo } from '../shared/numeros.js';
import { descreverQuantidade } from '../shared/formatacao.js';
import { calcularItensDoCatalogo, descreverQuantidadeDoItem } from './catalogo.js';
import { calcularLucro } from './lucro.js';

/** Quantidade assumida quando o usuário marca um serviço por unidade e ainda não digitou nada. */
export const QUANTIDADE_PADRAO = 1;

/**
 * @typedef {import('./formas.js').ParteDoTerreno} ParteDoTerreno
 * @typedef {import('./precos.js').Configuracao} Configuracao
 * @typedef {import('./precos.js').Servico} Servico
 */

/**
 * O que foi preenchido na tela e importa para o cálculo.
 * @typedef {Object} Pedido
 * @property {ParteDoTerreno[]} partes
 * @property {string[]} servicosSelecionados   ids dos serviços marcados
 * @property {Record<string, string|number>} quantidades  por id de serviço (só serviços por unidade)
 * @property {string} dificuldade
 * @property {string|number} deslocamento
 * @property {string|number} descarte
 * @property {string|number} [frete]   frete dos produtos
 * @property {Record<string, string|number>} [materiais]  quantidade por id do catálogo
 * @property {Configuracao|null} [precos]  preços da época do envio; com eles o orçamento não muda com a tabela de hoje
 */

/**
 * @typedef {Object} ItemDoOrcamento
 * @property {'servico'|'material'|'deslocamento'|'descarte'|'frete'} tipo
 * @property {string} descricao
 * @property {number} valor
 * @property {number} [fator]   Multiplicador de dificuldade aplicado (só serviços por m²).
 * @property {boolean} [aCombinar]  Sem preço (catálogo) ou sem a medida para calcular (área/metros).
 */

/**
 * @typedef {Object} ResultadoDoOrcamento
 * @property {number} areaTotal
 * @property {ItemDoOrcamento[]} itens
 * @property {number} subtotal
 * @property {boolean} valorMinimoAplicado
 * @property {number} total
 * @property {import('./lucro.js').Lucro} lucro   Só para o Cristiano; não vai no PDF, no texto nem no link.
 */

/**
 * Tabela que vale para este pedido: a da época do envio, se o pedido guarda uma, ou a de hoje.
 * Telefone e Pix são sempre os de hoje.
 *
 * @param {Pedido} pedido
 * @param {Configuracao} config  a tabela de hoje
 * @returns {Configuracao}
 */
export const configParaOPedido = (pedido, config) =>
  pedido.precos ? { ...pedido.precos, contato: config.contato } : config;

/**
 * @param {Pedido} pedido
 * @param {string} idDoServico
 * @returns {number}
 */
export function quantidadeDoServico(pedido, idDoServico) {
  const digitada = pedido.quantidades?.[idDoServico];
  return digitada === undefined ? QUANTIDADE_PADRAO : paraInteiroNaoNegativo(digitada);
}

/**
 * Regra de preço:
 * - Serviços por m²: área total × preço × fator de dificuldade.
 * - Serviços por metro linear (ex.: limitador): metros digitados × preço (sem fator).
 * - Serviços por m² sem área medida e por metro sem metros digitados ficam "a combinar" (valor 0).
 * - Serviços por unidade (ex.: poda): quantidade × preço (sem fator).
 * - Plantas e materiais do catálogo: quantidade × preço (sem fator); sem preço = "a combinar".
 * - Deslocamento, descarte e frete dos produtos são somados no fim.
 * - Com algum serviço marcado (ou produto com valor) e total abaixo do mínimo, cobra o mínimo.
 *
 * @param {Pedido} pedido
 * @param {Configuracao} configAtual  a tabela de hoje; o pedido com `precos` usa os dele
 * @returns {ResultadoDoOrcamento}
 */
export function calcularOrcamento(pedido, configAtual) {
  const config = configParaOPedido(pedido, configAtual);
  const areaTotal = calcularAreaTotal(pedido.partes);
  const fator = fatorDaDificuldade(config, pedido.dificuldade);
  const servicos = config.servicos.filter((servico) => pedido.servicosSelecionados.includes(servico.id));

  const itensDeServico = servicos.map((servico) =>
    calcularItemDeServico(servico, {
      areaTotal,
      fator,
      quantidade: quantidadeDoServico(pedido, servico.id),
      metros: paraNumeroPositivo(pedido.quantidades?.[servico.id]),
    }),
  );
  const itensDoCatalogo = calcularItensDoCatalogo(pedido.materiais ?? {}, config.catalogo ?? []);
  const itens = [...itensDeServico, ...itensDoCatalogo, ...calcularItensExtras(pedido)];

  const subtotal = arredondarCentavos(itens.reduce((soma, item) => soma + item.valor, 0));
  // Serviço marcado conta mesmo com preço 0 (ex.: remoção): o mínimo vale. Já o que está "a combinar" só por
  // falta de medida não conta, senão um orçamento novo, ainda sem terreno, já mostraria o mínimo.
  const contaComoCobranca = (item) => item.valor > 0 || !item.aCombinar;
  const temAlgoACobrar = itensDeServico.some(contaComoCobranca) || itensDoCatalogo.some((item) => item.valor > 0);
  const valorMinimoAplicado = temAlgoACobrar && subtotal < config.valorMinimo;
  const total = temAlgoACobrar ? Math.max(subtotal, config.valorMinimo) : 0;

  const lucro = calcularLucro({ itens }, pedido.materiais, config.catalogo ?? []);

  return { areaTotal, itens, subtotal, valorMinimoAplicado, total, lucro };
}

/**
 * @param {Servico} servico
 * @param {{areaTotal: number, fator: number, quantidade: number, metros: number}} contexto
 * @returns {ItemDoOrcamento}
 */
function calcularItemDeServico(servico, { areaTotal, fator, quantidade, metros }) {
  if (cobraPorArea(servico)) {
    return {
      tipo: 'servico',
      descricao: servico.nome,
      fator,
      valor: arredondarCentavos(areaTotal * servico.preco * fator),
      // Sem área medida não há como calcular: fica "a combinar" em vez de R$ 0,00.
      aCombinar: areaTotal <= 0,
    };
  }
  if (cobraPorMetro(servico)) {
    return {
      tipo: 'servico',
      descricao: metros > 0 ? `${servico.nome} (${descreverQuantidadeDoItem(metros, 'm')})` : servico.nome,
      valor: arredondarCentavos(metros * servico.preco),
      aCombinar: metros <= 0,
    };
  }
  return {
    tipo: 'servico',
    descricao: `${servico.nome} (${descreverQuantidade(quantidade, servico.unidade)})`,
    valor: arredondarCentavos(quantidade * servico.preco),
  };
}

/** @param {Pedido} pedido @returns {ItemDoOrcamento[]} */
function calcularItensExtras(pedido) {
  /** @type {ItemDoOrcamento[]} */
  const extras = [
    { tipo: 'deslocamento', descricao: 'Deslocamento', valor: paraNumeroPositivo(pedido.deslocamento) },
    { tipo: 'descarte', descricao: 'Descarte de resíduos', valor: paraNumeroPositivo(pedido.descarte) },
    { tipo: 'frete', descricao: 'Frete dos produtos', valor: paraNumeroPositivo(pedido.frete) },
  ];
  return extras.filter((item) => item.valor > 0);
}
