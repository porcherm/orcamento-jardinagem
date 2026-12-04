/**
 * Situação de cada orçamento salvo: Não enviado → Enviado → Aprovado → Feito → Pago.
 * Funções puras: devolvem um registro novo, sem mexer no original.
 */

export const STATUS = Object.freeze({
  SALVO: 'salvo',
  ENVIADO: 'enviado',
  APROVADO: 'aprovado',
  FEITO: 'feito',
  PAGO: 'pago',
});

/** Ordem em que o orçamento anda. @type {readonly string[]} */
export const ORDEM_DOS_STATUS = Object.freeze([
  STATUS.SALVO,
  STATUS.ENVIADO,
  STATUS.APROVADO,
  STATUS.FEITO,
  STATUS.PAGO,
]);

export const NOMES_DOS_STATUS = Object.freeze({
  [STATUS.SALVO]: 'Não enviado',
  [STATUS.ENVIADO]: 'Enviado',
  [STATUS.APROVADO]: 'Aprovado',
  [STATUS.FEITO]: 'Feito',
  [STATUS.PAGO]: 'Pago',
});

/** Texto do botão que leva ao próximo status (o "próximo passo" de cada orçamento). */
const ACOES = Object.freeze({
  [STATUS.SALVO]: 'Marcar como enviado',
  [STATUS.ENVIADO]: 'Cliente aprovou',
  [STATUS.APROVADO]: 'Serviço feito',
  [STATUS.FEITO]: 'Recebi o pagamento',
});

/** @param {unknown} valor @returns {valor is string} */
export const ehStatus = (valor) => ORDEM_DOS_STATUS.includes(/** @type {any} */ (valor));

/**
 * @param {string} status
 * @returns {{status: string, rotulo: string}|null} null quando já está pago
 */
export function proximaAcao(status) {
  const posicao = ORDEM_DOS_STATUS.indexOf(status);
  const proximo = ORDEM_DOS_STATUS[posicao + 1];
  return proximo ? { status: proximo, rotulo: ACOES[status] } : null;
}

/**
 * @typedef {Object} ComStatus
 * @property {string} status
 * @property {Record<string, number>} datas   Quando entrou em cada status (timestamp).
 */

/**
 * Muda o status e anota a data. Voltar para um status anterior apaga as datas
 * dos que vêm depois (ex.: desmarcar "Pago" tira o valor do "Recebido" do mês).
 *
 * @template {ComStatus} T
 * @param {T} registro
 * @param {string} status
 * @param {number} [agora]
 * @returns {T}
 */
export function mudarStatus(registro, status, agora = Date.now()) {
  if (!ehStatus(status) || registro.status === status) return registro;
  const limite = ORDEM_DOS_STATUS.indexOf(status);
  const datas = Object.fromEntries(
    Object.entries(registro.datas ?? {}).filter(([chave]) => ORDEM_DOS_STATUS.indexOf(chave) < limite),
  );
  return { ...registro, status, datas: { ...datas, [status]: agora } };
}

/**
 * Copiar ou mandar no WhatsApp conta como "enviado", mas nunca faz um orçamento já aprovado voltar.
 * @template {ComStatus} T
 * @param {T} registro
 * @param {number} [agora]
 * @returns {T}
 */
export function marcarComoEnviado(registro, agora = Date.now()) {
  return registro.status === STATUS.SALVO ? mudarStatus(registro, STATUS.ENVIADO, agora) : registro;
}
