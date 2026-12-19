/**
 * Operações sobre a lista de orçamentos salvos.
 * Todas as funções são puras: recebem a lista e devolvem uma nova,
 * sem mexer na original. Quem grava no aparelho é a camada `infra`.
 */

import { STATUS, ehStatus, mudarStatus } from './status.js';

export const LIMITE_DO_HISTORICO = 300;

/** Quantos orçamentos antes do limite o app começa a avisar que os mais antigos vão ser apagados. */
export const FOLGA_DO_AVISO = 30;

/**
 * Aviso para a aba Salvos quando o histórico está perto de encher (ou cheio). Passou do limite, salvar apaga o
 * mais antigo, no aparelho e na nuvem.
 *
 * @param {number} quantidade  orçamentos salvos agora
 * @param {number} [limite]
 * @returns {string} '' quando ainda há folga
 */
export function avisoDeLimite(quantidade, limite = LIMITE_DO_HISTORICO) {
  if (quantidade < limite - FOLGA_DO_AVISO) return '';
  const consequencia = 'os mais antigos são apagados (também da nuvem)';
  return quantidade >= limite
    ? `O histórico está cheio (${limite} orçamentos): ao salvar mais um, ${consequencia}.`
    : `Você tem ${quantidade} de ${limite} orçamentos salvos. Ao passar de ${limite}, ${consequencia}.`;
}

/**
 * @typedef {Object} RegistroDoHistorico
 * @property {string} id
 * @property {number} salvoEm     timestamp
 * @property {string} cliente
 * @property {string} endereco
 * @property {number} areaTotal
 * @property {number} total
 * @property {import('./lucro.js').Lucro} [lucro]  Valores na hora de salvar; falta nos salvos antigos.
 * @property {string} resumoDosServicos
 * @property {Object} pedido      Estado completo, para reabrir o orçamento.
 * @property {number} criadoEm    timestamp da primeira vez que foi salvo
 * @property {string} status      um dos valores de STATUS
 * @property {Record<string, number>} datas  quando entrou em cada status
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
    lucro: resultado.lucro,
    resumoDosServicos: resultado.itens
      .filter((item) => item.tipo === 'servico')
      .map((item) => item.descricao)
      .join(', '),
    pedido: structuredClone(pedido),
    criadoEm: agora,
    status: STATUS.SALVO,
    datas: { [STATUS.SALVO]: agora },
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
  const anterior = historico.find((item) => item.id === registro.id);
  // Salvar de novo não perde a situação nem a data de criação.
  const atualizado = anterior
    ? { ...registro, criadoEm: anterior.criadoEm, status: anterior.status, datas: anterior.datas }
    : registro;
  return [atualizado, ...historico.filter((item) => item.id !== registro.id)].slice(0, limite);
}

/**
 * Aplica uma mudança a um registro, mantendo a posição dele na lista.
 *
 * @param {RegistroDoHistorico[]} historico
 * @param {string} id
 * @param {(registro: RegistroDoHistorico) => RegistroDoHistorico} mudanca
 * @returns {RegistroDoHistorico[]}
 */
export function atualizarNoHistorico(historico, id, mudanca) {
  return historico.map((item) => (item.id === id ? mudanca(item) : item));
}

/**
 * @param {RegistroDoHistorico[]} historico
 * @param {string} id
 * @param {string} status
 * @param {number} [agora]
 */
export const alterarStatusNoHistorico = (historico, id, status, agora = Date.now()) =>
  atualizarNoHistorico(historico, id, (registro) => mudarStatus(registro, status, agora));

/**
 * @param {RegistroDoHistorico[]} historico
 * @param {string} filtro  'todos' ou um status
 * @returns {RegistroDoHistorico[]}
 */
export const filtrarPorStatus = (historico, filtro) =>
  ehStatus(filtro) ? historico.filter((item) => item.status === filtro) : historico;

/**
 * @param {RegistroDoHistorico[]} historico
 * @returns {Record<string, number>} quantos orçamentos em cada status, mais "todos"
 */
export function contarPorStatus(historico) {
  const contagem = Object.fromEntries(Object.values(STATUS).map((status) => [status, 0]));
  historico.forEach((item) => (contagem[item.status] += 1));
  return { todos: historico.length, ...contagem };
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
 * Apaga um orçamento do histórico, cuidando do orçamento aberto na tela:
 * - se ele for o apagado, ganha código novo (salvar de novo não ressuscita o apagado);
 * - `desfazer` devolve o registro e, se o aberto ainda for aquele, o código antigo
 *   (senão salvar criaria uma cópia do orçamento restaurado).
 *
 * @template {{id: string|null}} P
 * @param {RegistroDoHistorico[]} historico
 * @param {P} pedidoAberto
 * @param {string} id
 * @param {string} [idNovo]
 * @returns {null | {historico: RegistroDoHistorico[], pedido: P,
 *   desfazer: (historicoAtual: RegistroDoHistorico[], pedidoAtual: P) => {historico: RegistroDoHistorico[], pedido: P}}}
 */
export function apagarOrcamento(historico, pedidoAberto, id, idNovo = gerarIdDeOrcamento()) {
  const { historico: semEle, removido, posicao } = removerDoHistorico(historico, id);
  if (!removido) return null;
  const eraOAberto = pedidoAberto.id === id;
  return {
    historico: semEle,
    pedido: eraOAberto ? { ...pedidoAberto, id: idNovo } : pedidoAberto,
    desfazer: (historicoAtual, pedidoAtual) => ({
      historico: restaurarNoHistorico(historicoAtual, removido, posicao),
      pedido: eraOAberto && pedidoAtual.id === idNovo ? { ...pedidoAtual, id } : pedidoAtual,
    }),
  };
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
  return historico.filter((item) =>
    normalizarTexto(`${item.cliente} ${item.endereco} ${codigoDoOrcamento(item.id)}`).includes(busca),
  );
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
  return salvo
    .filter((item) => item && typeof item.id === 'string' && Number.isFinite(item.total) && item.pedido)
    .map(normalizarSituacao);
}

/** Orçamentos salvos antes de existir status entram como "Não enviado", com a data em que foram salvos. */
function normalizarSituacao(item) {
  const salvoEm = Number.isFinite(item.salvoEm) ? item.salvoEm : 0;
  const datas =
    item.datas && typeof item.datas === 'object'
      ? Object.fromEntries(
          Object.entries(item.datas).filter(([chave, data]) => ehStatus(chave) && Number.isFinite(data)),
        )
      : {};
  return {
    ...item,
    salvoEm,
    criadoEm: Number.isFinite(item.criadoEm) ? item.criadoEm : salvoEm,
    status: ehStatus(item.status) ? item.status : STATUS.SALVO,
    datas: Object.keys(datas).length ? datas : { [STATUS.SALVO]: salvoEm },
  };
}

/**
 * Código curto para o cliente e o Cristiano falarem do mesmo orçamento ("ABC123").
 * @param {string} id
 * @returns {string}
 */
export const codigoDoOrcamento = (id) =>
  String(id)
    .replace(/[^a-z0-9]/gi, '')
    .slice(-6)
    .toUpperCase();
