/**
 * Operações sobre a lista de orçamentos salvos.
 * Todas as funções são puras: recebem a lista e devolvem uma nova,
 * sem mexer na original. Quem grava no aparelho é a camada `infra`.
 */

export const LIMITE_DO_HISTORICO = 300;

/**
 * @typedef {Object} RegistroDoHistorico
 * @property {string} id
 * @property {number} salvoEm     timestamp
 * @property {string} cliente
 * @property {string} endereco
 * @property {number} areaTotal
 * @property {number} total
 * @property {string} resumoDosServicos
 * @property {Object} pedido      Estado completo, para reabrir o orçamento.
 */

/**
 * @param {number} [agora]
 * @returns {string}
 */
export function gerarIdDeOrcamento(agora = Date.now()) {
  return `orc-${agora.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Cria o registro que vai pro histórico a partir do pedido e do resultado calculado.
 *
 * @param {{id: string, cliente: string, endereco: string}} pedido  Já com id definido.
 * @param {import('./orcamento.js').ResultadoDoOrcamento} resultado
 * @param {number} [agora]
 * @returns {RegistroDoHistorico}
 */
export function criarRegistro(pedido, resultado, agora = Date.now()) {
  return {
    id: pedido.id,
    salvoEm: agora,
    cliente: pedido.cliente.trim(),
    endereco: pedido.endereco.trim(),
    areaTotal: resultado.areaTotal,
    total: resultado.total,
    resumoDosServicos: resultado.itens
      .filter((item) => item.tipo === 'servico')
      .map((item) => item.descricao)
      .join(', '),
    pedido: structuredClone(pedido),
  };
}

/**
 * Coloca o registro no topo. Se já existir um com o mesmo id, ele é substituído
 * (é assim que "abrir, mudar e salvar" atualiza em vez de duplicar).
 *
 * @param {RegistroDoHistorico[]} historico
 * @param {RegistroDoHistorico} registro
 * @param {number} [limite]
 * @returns {RegistroDoHistorico[]}
 */
export function salvarNoHistorico(historico, registro, limite = LIMITE_DO_HISTORICO) {
  return [registro, ...historico.filter((item) => item.id !== registro.id)].slice(0, limite);
}

/**
 * @param {RegistroDoHistorico[]} historico
 * @param {string} id
 * @returns {{historico: RegistroDoHistorico[], removido: RegistroDoHistorico|null, posicao: number}}
 *   `removido` e `posicao` servem para o botão "Desfazer".
 */
export function removerDoHistorico(historico, id) {
  const posicao = historico.findIndex((item) => item.id === id);
  if (posicao < 0) return { historico, removido: null, posicao: -1 };
  return {
    historico: historico.filter((_, indice) => indice !== posicao),
    removido: historico[posicao],
    posicao,
  };
}

/**
 * Desfaz uma remoção, devolvendo o registro para onde ele estava.
 *
 * @param {RegistroDoHistorico[]} historico
 * @param {RegistroDoHistorico} registro
 * @param {number} posicao
 * @returns {RegistroDoHistorico[]}
 */
export function restaurarNoHistorico(historico, registro, posicao) {
  const copia = historico.filter((item) => item.id !== registro.id);
  copia.splice(Math.min(Math.max(posicao, 0), copia.length), 0, registro);
  return copia;
}

/**
 * Busca por cliente ou endereço, sem diferenciar maiúsculas nem acentos
 * ("lucia" encontra "Lúcia").
 *
 * @param {RegistroDoHistorico[]} historico
 * @param {string} termo
 * @returns {RegistroDoHistorico[]}
 */
export function filtrarHistorico(historico, termo) {
  const busca = normalizarTexto(termo);
  if (!busca) return historico;
  return historico.filter((item) => normalizarTexto(`${item.cliente} ${item.endereco}`).includes(busca));
}

/** @param {unknown} texto */
function normalizarTexto(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Garante que o que veio do armazenamento é uma lista de registros utilizáveis.
 *
 * @param {unknown} salvo
 * @returns {RegistroDoHistorico[]}
 */
export function normalizarHistorico(salvo) {
  if (!Array.isArray(salvo)) return [];
  return salvo.filter(
    (item) => item && typeof item.id === 'string' && typeof item.total === 'number' && item.pedido,
  );
}
