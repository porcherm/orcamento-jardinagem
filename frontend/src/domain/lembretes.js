/**
 * Lembretes da agenda: quais compromissos já estão na hora de avisar. Só a conta; quem mostra a
 * notificação é infra/notificacoes.js.
 *
 * Não há servidor, então o aviso só sai com o app aberto (ou ao abrir). Com o app fechado quem avisa é o
 * alarme do calendário (.ics / Google Agenda).
 */
import { momentoLocal, rotuloDoDia, dataDeHoje } from './agenda-datas.js';
import { descreverHorario, emAberto, intervaloDoCompromisso } from './agenda.js';

/** Quanto antes do começo o aviso sai. */
export const ANTECEDENCIAS = Object.freeze([
  { minutos: 30, nome: '30 minutos antes' },
  { minutos: 60, nome: '1 hora antes' },
  { minutos: 120, nome: '2 horas antes' },
  { minutos: 1440, nome: '1 dia antes' },
]);

const ANTECEDENCIA_PADRAO = 60;
const LIMITE_DE_AVISADOS = 200;

/**
 * @typedef {Object} Preferencias
 * @property {boolean} ligado         começa desligado: pedir permissão só quando a pessoa ligar
 * @property {number} antecedencia    minutos
 * @property {string[]} avisados      chaves dos lembretes já mostrados, para não repetir
 */

/** @returns {Preferencias} */
export const criarPreferenciasPadrao = () => ({ ligado: false, antecedencia: ANTECEDENCIA_PADRAO, avisados: [] });

/** @param {unknown} salvo @returns {Preferencias} */
export function normalizarPreferencias(salvo) {
  const dados = /** @type {Record<string, any>} */ (salvo && typeof salvo === 'object' ? salvo : {});
  const antecedenciaValida = ANTECEDENCIAS.some((opcao) => opcao.minutos === dados.antecedencia);
  return {
    ligado: dados.ligado === true,
    antecedencia: antecedenciaValida ? dados.antecedencia : ANTECEDENCIA_PADRAO,
    avisados: Array.isArray(dados.avisados) ? dados.avisados.filter((chave) => typeof chave === 'string') : [],
  };
}

/**
 * Muda de data, hora ou período e o lembrete volta a valer.
 * @param {import('./agenda.js').Compromisso} compromisso
 */
export const chaveDoLembrete = (compromisso) =>
  [compromisso.id, compromisso.data, compromisso.dias, compromisso.periodo, compromisso.hora].join('|');

/** Guarda só os últimos avisados. @param {string[]} avisados @param {string[]} novos */
export const registrarAvisados = (avisados, novos) => [...avisados, ...novos].slice(-LIMITE_DE_AVISADOS);

/**
 * @typedef {Object} Lembrete
 * @property {string} chave
 * @property {string} titulo
 * @property {string} corpo
 */

/** @param {import('./agenda.js').Compromisso} compromisso @param {string} hoje @returns {string} */
function corpoDoLembrete(compromisso, hoje) {
  const quando = `${rotuloDoDia(compromisso.data, hoje)} · ${descreverHorario(compromisso)}`;
  return [quando, compromisso.cliente, compromisso.endereco].filter(Boolean).join(' · ');
}

/**
 * Compromissos em aberto que já entraram na janela de aviso (começam em até `antecedencia` minutos) e ainda
 * não acabaram, e que não foram avisados antes.
 *
 * @param {import('./agenda.js').Compromisso[]} compromissos
 * @param {{agora?: Date, antecedencia: number, avisados: string[]}} opcoes
 * @returns {Lembrete[]}
 */
export function lembretesDevidos(compromissos, { agora = new Date(), antecedencia, avisados }) {
  const hoje = dataDeHoje(agora);
  const instante = agora.getTime();
  return emAberto(compromissos)
    .filter((compromisso) => !avisados.includes(chaveDoLembrete(compromisso)))
    .filter((compromisso) => {
      const { inicio, fim } = intervaloDoCompromisso(compromisso);
      const comeca = momentoLocal(compromisso.data, inicio % 1440).getTime();
      const termina = comeca + (fim - inicio) * 60_000;
      return instante >= comeca - antecedencia * 60_000 && instante < termina;
    })
    .map((compromisso) => ({
      chave: chaveDoLembrete(compromisso),
      titulo: compromisso.titulo,
      corpo: corpoDoLembrete(compromisso, hoje),
    }));
}
