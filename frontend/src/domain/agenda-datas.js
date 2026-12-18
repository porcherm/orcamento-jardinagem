/**
 * Datas e horas da agenda, sem fuso horário: o dia é um texto "AAAA-MM-DD" e a hora "HH:MM", como a pessoa vê.
 * (new Date('2026-12-18') seria lido como UTC e voltaria para a noite do dia 17 no Brasil.)
 * A conta de dias usa UTC só como régua, por isso o horário de verão não atrapalha.
 */

const MS_POR_DIA = 86_400_000;
const NOMES_DOS_MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];
export const NOMES_DOS_DIAS_CURTOS = Object.freeze(['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']);

const doisDigitos = (numero) => String(numero).padStart(2, '0');
const formatadorDoDia = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** @param {unknown} texto @returns {texto is string} */
export function ehData(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [ano, mes, dia] = texto.split('-').map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
}

/** @param {unknown} texto @returns {texto is string} */
export const ehHora = (texto) => typeof texto === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(texto);

/** @param {string} hora "14:30" @returns {number} minutos desde a meia-noite */
export function minutosDaHora(hora) {
  const [horas, minutos] = hora.split(':').map(Number);
  return horas * 60 + minutos;
}

/** @param {number} minutos @returns {string} "14:30" */
export const horaDosMinutos = (minutos) => `${doisDigitos(Math.floor(minutos / 60))}:${doisDigitos(minutos % 60)}`;

/** @param {string} data @returns {number} dias desde 1970, uma régua para somar e comparar */
export function numeroDoDia(data) {
  const [ano, mes, dia] = data.split('-').map(Number);
  return Math.round(Date.UTC(ano, mes - 1, dia) / MS_POR_DIA);
}

/** @param {number} numero @returns {string} */
export const dataDoNumero = (numero) => new Date(numero * MS_POR_DIA).toISOString().slice(0, 10);

/** @param {string} data @param {number} dias @returns {string} */
export const somarDias = (data, dias) => dataDoNumero(numeroDoDia(data) + dias);

/** O dia de hoje no relógio de quem está usando. @param {Date} [agora] @returns {string} */
export const dataDeHoje = (agora = new Date()) =>
  `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`;

/** Momento (relógio local) de um dia e um minuto do dia. */
export function momentoLocal(data, minutos) {
  const [ano, mes, dia] = data.split('-').map(Number);
  return new Date(ano, mes - 1, dia, Math.floor(minutos / 60), minutos % 60);
}

/** @param {string} data @returns {string} ex.: "18/12" */
export const formatarDiaEMes = (data) => `${data.slice(8, 10)}/${data.slice(5, 7)}`;

/**
 * "Hoje", "Amanhã" ou "quarta-feira, 18 de dezembro".
 * @param {string} data
 * @param {string} hoje
 */
export function rotuloDoDia(data, hoje) {
  const diferenca = numeroDoDia(data) - numeroDoDia(hoje);
  if (diferenca === 0) return 'Hoje';
  if (diferenca === 1) return 'Amanhã';
  if (diferenca === -1) return 'Ontem';
  return formatadorDoDia.format(new Date(`${data}T12:00:00Z`));
}

/** @param {number} ano @param {number} mes 0 a 11 */
export const nomeDoMes = (ano, mes) => `${NOMES_DOS_MESES[mes]} de ${ano}`;

/** @param {string} data @returns {{ano: number, mes: number}} mes de 0 a 11 */
export function mesDaData(data) {
  const [ano, mes] = data.split('-').map(Number);
  return { ano, mes: mes - 1 };
}

/** @param {{ano: number, mes: number}} base @param {number} diferenca meses @returns {{ano: number, mes: number}} */
export function somarMeses({ ano, mes }, diferenca) {
  const total = ano * 12 + mes + diferenca;
  return { ano: Math.floor(total / 12), mes: ((total % 12) + 12) % 12 };
}

/**
 * Semanas de um mês, de domingo a sábado, com os dias vizinhos para completar a primeira e a última.
 * @param {number} ano
 * @param {number} mes 0 a 11
 * @returns {{data: string, doMes: boolean}[][]}
 */
export function montarGradeDoMes(ano, mes) {
  const primeiro = numeroDoDia(`${ano}-${doisDigitos(mes + 1)}-01`);
  const diaDaSemana = new Date(primeiro * MS_POR_DIA).getUTCDay();
  const diasNoMes = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  const semanas = Math.ceil((diaDaSemana + diasNoMes) / 7);
  return Array.from({ length: semanas }, (_, semana) =>
    Array.from({ length: 7 }, (__, dia) => {
      const numero = primeiro - diaDaSemana + semana * 7 + dia;
      const data = dataDoNumero(numero);
      return { data, doMes: Number(data.slice(5, 7)) === mes + 1 };
    }),
  );
}
