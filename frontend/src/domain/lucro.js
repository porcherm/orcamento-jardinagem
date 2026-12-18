/**
 * Lucro do orçamento, para o Cristiano ver na aba Salvos (o cliente nunca vê).
 *
 * - Lucro dos serviços: tudo que foi cobrado de serviço (mão de obra). Deslocamento, descarte, frete
 *   e a diferença até o valor mínimo ficam de fora.
 * - Lucro dos produtos: o que foi cobrado menos o preço de compra (quantidade × (venda − compra)).
 *   Produto sem preço de venda ("a combinar") ou sem preço de compra não entra na conta; este
 *   último é contado em `produtosSemCompra` para a tela avisar.
 */
import { arredondarCentavos } from '../shared/numeros.js';
import { lerQuantidade } from './catalogo.js';

/**
 * @typedef {Object} Lucro
 * @property {number} servicos
 * @property {number} produtos
 * @property {number} produtosSemCompra  produtos cobrados cujo preço de compra não foi informado
 */

/**
 * @param {{itens: import('./orcamento.js').ItemDoOrcamento[]}} resultado
 * @param {Record<string, string|number>|undefined} materiais  quantidade por id do catálogo
 * @param {import('./catalogo.js').ItemDoCatalogo[]} catalogo
 * @returns {Lucro}
 */
export function calcularLucro(resultado, materiais, catalogo) {
  const servicos = resultado.itens
    .filter((item) => item.tipo === 'servico')
    .reduce((soma, item) => soma + item.valor, 0);
  const cobrados = catalogo
    .map((item) => ({ item, quantidade: lerQuantidade(item, materiais?.[item.id]) }))
    .filter(({ item, quantidade }) => quantidade > 0 && item.preco !== null);
  const comCompra = cobrados.filter(({ item }) => item.custo !== null);
  const produtos = comCompra.reduce((soma, { item, quantidade }) => {
    const margem = Number(item.preco) - Number(item.custo);
    return soma + quantidade * margem;
  }, 0);
  return {
    servicos: arredondarCentavos(servicos),
    produtos: arredondarCentavos(produtos),
    produtosSemCompra: cobrados.length - comCompra.length,
  };
}
