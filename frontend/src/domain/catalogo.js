/**
 * Catálogo de espécies e materiais que o Cristiano escolhe no orçamento.
 *
 * Quase todos os preços começam vazios ("a combinar") de propósito: quem sabe o preço de cada muda,
 * placa de grama ou saco é ele. Assim que ele preenche em Preços, o item entra na conta.
 */
import { arredondarCentavos, paraInteiroNaoNegativo, paraNumeroPositivo } from '../shared/numeros.js';

export const UNIDADES_DO_CATALOGO = Object.freeze({
  METRO_QUADRADO: 'm²',
  METRO_LINEAR: 'm',
  MUDA: 'muda',
  SACO: 'saco',
  BALDE: 'balde',
  UNIDADE: 'unidade',
});
const { METRO_QUADRADO, METRO_LINEAR, MUDA, SACO, BALDE, UNIDADE } = UNIDADES_DO_CATALOGO;

/**
 * @typedef {Object} ItemDoCatalogo
 * @property {string} id
 * @property {string} nome
 * @property {string} categoria
 * @property {string} unidade        um dos valores de UNIDADES_DO_CATALOGO
 * @property {number|null} preco     por unidade; null = ainda sem preço ("a combinar")
 * @property {number|null} custo     preço de compra por unidade (só o Cristiano vê); null = não informado
 */

/** Categorias na ordem em que aparecem. */
export const CATEGORIAS = Object.freeze([
  { id: 'gramas', nome: 'Gramas', unidade: METRO_QUADRADO },
  { id: 'ornamentais', nome: 'Plantas ornamentais', unidade: MUDA },
  { id: 'flores', nome: 'Flores', unidade: MUDA },
  { id: 'forracoes', nome: 'Forrações e bordaduras', unidade: MUDA },
  { id: 'materiais', nome: 'Materiais de acabamento', unidade: SACO },
]);

/**
 * Itens por categoria. Cada um é um nome ou, quando foge do padrão da categoria,
 * `{ nome, unidade?, preco? }` (ex.: Moréia é vendida por balde). Espécie repetida
 * em duas categorias aparece só na primeira.
 */
const NOMES = {
  gramas: [
    'Grama-esmeralda',
    'Grama São Carlos',
    'Grama-batatais',
    'Grama-bermuda',
    'Grama Santo Agostinho',
    'Grama-coreana',
  ],
  ornamentais: [
    { nome: 'Moréia', unidade: BALDE, preco: 28 },
    'Agapanto',
    'Primavera',
    'Hibisco',
    'Clúsia',
    { nome: 'Buxinho', preco: 45 },
    'Azaleia',
    'Camélia',
    'Clívia',
    'Aspidistra',
    'Asplênio',
    'Lanterninha',
  ],
  flores: [
    'Petúnia',
    'Gerânio',
    'Amor-perfeito',
    'Begônia',
    'Gazânia',
    'Zínia',
    'Hortênsia',
    'Roseira',
    'Tagetes',
    'Verbena',
    'Margarida-do-campo',
    'Lírio-dos-ventos',
  ],
  forracoes: ['Grama-preta', 'Grama-amendoim', 'Liríope', 'Trapoeraba-roxa', 'Bacopa-amarela', 'Verbena-vermelha'],
  materiais: [
    'Casca de pinus',
    'Pedras decorativas',
    'Seixos naturais',
    'Brita branca',
    'Brita rosa',
    'Terra vegetal',
    'Substrato',
    'Húmus de minhoca',
    'Adubo orgânico',
    { nome: 'Limitador de grama', unidade: METRO_LINEAR, preco: 6 },
    { nome: 'Manta bidim', unidade: METRO_LINEAR, preco: 10 },
    { nome: 'Pisante', unidade: UNIDADE, preco: 50 },
  ],
};

/** "Grama São Carlos" → "grama-sao-carlos" */
export const criarIdDoItem = (nome) =>
  nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** @returns {ItemDoCatalogo[]} */
export function criarCatalogoPadrao() {
  const vistos = new Set();
  return CATEGORIAS.flatMap((categoria) =>
    NOMES[categoria.id]
      .map((entrada) => (typeof entrada === 'string' ? { nome: entrada } : entrada))
      .map(({ nome, unidade = categoria.unidade, preco = null }) => ({
        id: criarIdDoItem(nome),
        nome,
        categoria: categoria.id,
        unidade,
        preco,
        custo: null,
      }))
      .filter((item) => !vistos.has(item.id) && vistos.add(item.id)),
  );
}

const precoValido = (valor) => (typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 ? valor : null);

/**
 * Junta os preços salvos no aparelho com o catálogo padrão: itens novos aparecem,
 * preços inválidos voltam a "sem preço". Nome, categoria e unidade sempre vêm do padrão.
 * @param {unknown} salvo
 * @returns {ItemDoCatalogo[]}
 */
export function mesclarCatalogo(salvo) {
  const lista = Array.isArray(salvo) ? salvo : [];
  return criarCatalogoPadrao().map((item) => {
    const anterior = lista.find((outro) => outro && outro.id === item.id);
    // Sem preço salvo, vale o preço de fábrica do item (se tiver um).
    return { ...item, preco: precoValido(anterior?.preco) ?? item.preco, custo: precoValido(anterior?.custo) };
  });
}

/** Medidas (m², m) aceitam decimais (12,5 m² de grama); mudas, sacos, baldes e unidades são inteiros. */
export const aceitaDecimais = (item) => item.unidade === METRO_QUADRADO || item.unidade === METRO_LINEAR;

export const lerQuantidade = (item, valor) =>
  aceitaDecimais(item) ? paraNumeroPositivo(valor) : paraInteiroNaoNegativo(valor);

const PLURAIS = {
  [MUDA]: 'mudas',
  [SACO]: 'sacos',
  [BALDE]: 'baldes',
  [UNIDADE]: 'unidades',
  [METRO_QUADRADO]: 'm²',
  [METRO_LINEAR]: 'm',
};

/** @param {number} quantidade @param {string} unidade @returns {string} ex.: "5 mudas", "1 saco", "12,5 m²" */
export function descreverQuantidadeDoItem(quantidade, unidade) {
  const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(quantidade);
  return `${numero} ${quantidade === 1 ? unidade : (PLURAIS[unidade] ?? unidade)}`;
}

/**
 * Quantidade depois de tocar em − ou +. Na primeira vez que se toca + numa grama,
 * a quantidade já vem com a área medida do terreno (arredondada para cima).
 * @param {ItemDoCatalogo} item
 * @param {number} atual
 * @param {number} diferenca  1 ou -1
 * @param {number} areaTotal
 */
export function proximaQuantidade(item, atual, diferenca, areaTotal) {
  if (atual === 0 && diferenca > 0 && item.unidade === METRO_QUADRADO && areaTotal > 0) return Math.ceil(areaTotal);
  return Math.max(0, Math.floor(atual) + diferenca);
}

/**
 * @typedef {import('./orcamento.js').ItemDoOrcamento} ItemDoOrcamento
 * @param {Record<string, string|number>} materiais  quantidade por id
 * @param {ItemDoCatalogo[]} catalogo
 * @returns {ItemDoOrcamento[]} na ordem do catálogo; sem preço = "a combinar", valor 0
 */
export function calcularItensDoCatalogo(materiais, catalogo) {
  return catalogo
    .map((item) => ({ item, quantidade: lerQuantidade(item, materiais?.[item.id]) }))
    .filter(({ quantidade }) => quantidade > 0)
    .map(({ item, quantidade }) => ({
      tipo: /** @type {const} */ ('material'),
      descricao: `${item.nome} (${descreverQuantidadeDoItem(quantidade, item.unidade)})`,
      valor: item.preco === null ? 0 : arredondarCentavos(quantidade * item.preco),
      aCombinar: item.preco === null,
    }));
}

/**
 * Busca sem acento e sem maiúsculas ("moreia" encontra "Moréia").
 * @param {ItemDoCatalogo[]} catalogo
 * @param {string} termo
 */
export function buscarNoCatalogo(catalogo, termo) {
  const limpar = (texto) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const busca = limpar(termo ?? '');
  return busca ? catalogo.filter((item) => limpar(item.nome).includes(busca)) : catalogo;
}
