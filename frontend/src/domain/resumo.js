/**
 * Resumo do mês para a aba Salvos: quanto foi orçado, aprovado, recebido e o que falta receber.
 */
import { ORDEM_DOS_STATUS, STATUS } from './status.js';
import { arredondarCentavos } from '../shared/numeros.js';

/**
 * @typedef {{quantidade: number, valor: number}} Soma
 * @typedef {Object} ResumoDoMes
 * @property {Soma} orcado      Orçamentos criados no mês.
 * @property {Soma} aprovado    Aprovados no mês (inclui os que já foram feitos ou pagos).
 * @property {Soma} recebido    Pagos no mês.
 * @property {Soma} aReceber    Agora, de qualquer mês: aprovados ou feitos que ainda não foram pagos.
 * @property {number|null} taxaDeAprovacao  Dos enviados criados no mês, quantos % foram aprovados.
 */

/** Aprovados ou feitos: o serviço está combinado, falta o dinheiro. @type {readonly string[]} */
const A_RECEBER = [STATUS.APROVADO, STATUS.FEITO];

/** @param {number|undefined} data @param {number} ano @param {number} mes 0 = janeiro */
const noMes = (data, ano, mes) => {
  if (typeof data !== 'number') return false;
  const dia = new Date(data);
  return dia.getFullYear() === ano && dia.getMonth() === mes;
};

/** @param {{total: number}[]} lista @returns {Soma} */
const somar = (lista) => ({
  quantidade: lista.length,
  valor: arredondarCentavos(lista.reduce((total, item) => total + item.total, 0)),
});

const chegouEm = (registro, status) => ORDEM_DOS_STATUS.indexOf(registro.status) >= ORDEM_DOS_STATUS.indexOf(status);

/** Primeira data a partir de "aprovado" (quem pula direto para feito/pago também conta como aprovado). */
const dataDaAprovacao = (registro) =>
  registro.datas?.[STATUS.APROVADO] ?? registro.datas?.[STATUS.FEITO] ?? registro.datas?.[STATUS.PAGO];

/**
 * @param {import('./historico.js').RegistroDoHistorico[]} historico
 * @param {number} ano
 * @param {number} mes  0 = janeiro
 * @returns {ResumoDoMes}
 */
export function resumirMes(historico, ano, mes) {
  const criados = historico.filter((registro) => noMes(registro.criadoEm, ano, mes));
  const enviados = criados.filter((registro) => chegouEm(registro, STATUS.ENVIADO));
  const aprovadosEntreEnviados = enviados.filter((registro) => chegouEm(registro, STATUS.APROVADO));

  return {
    orcado: somar(criados),
    aprovado: somar(historico.filter((registro) => noMes(dataDaAprovacao(registro), ano, mes))),
    recebido: somar(historico.filter((registro) => noMes(registro.datas?.[STATUS.PAGO], ano, mes))),
    aReceber: somar(historico.filter((registro) => A_RECEBER.includes(registro.status))),
    taxaDeAprovacao: enviados.length ? Math.round((aprovadosEntreEnviados.length / enviados.length) * 100) : null,
  };
}

/** Mês anterior ou seguinte. @param {{ano: number, mes: number}} atual @param {number} passo */
export function somarMeses({ ano, mes }, passo) {
  const data = new Date(ano, mes + passo, 1);
  return { ano: data.getFullYear(), mes: data.getMonth() };
}

/**
 * Quem ainda deve: aprovados ou feitos, do mais antigo para o mais novo (o mais atrasado primeiro).
 * @param {import('./historico.js').RegistroDoHistorico[]} historico
 */
export function listarAReceber(historico) {
  return historico
    .filter((registro) => A_RECEBER.includes(registro.status))
    .sort((a, b) => (dataDaAprovacao(a) ?? a.criadoEm) - (dataDaAprovacao(b) ?? b.criadoEm));
}

/**
 * Pagamentos que entraram no mês, do mais recente para o mais antigo.
 * @param {import('./historico.js').RegistroDoHistorico[]} historico
 * @param {number} ano
 * @param {number} mes  0 = janeiro
 */
export function listarRecebidosNoMes(historico, ano, mes) {
  return historico
    .filter((registro) => noMes(registro.datas?.[STATUS.PAGO], ano, mes))
    .sort((a, b) => b.datas[STATUS.PAGO] - a.datas[STATUS.PAGO]);
}
