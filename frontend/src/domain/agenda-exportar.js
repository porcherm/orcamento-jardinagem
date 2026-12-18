/**
 * O que sai da agenda para fora do app: link do Google Agenda, arquivo .ics (qualquer calendário), rota no
 * mapa e a mensagem de confirmação para o cliente. Tudo texto puro; quem abre ou baixa é a tela.
 */
import { dataDoNumero, formatarDiaEMes } from './agenda-datas.js';
import { PERIODOS, intervaloDoCompromisso } from './agenda.js';
import { telefoneParaWhatsApp } from './link-do-cliente.js';
import { NOME_DO_NEGOCIO } from './mensagem.js';

const doisDigitos = (numero) => String(numero).padStart(2, '0');
/** Começo do dia todo no calendário, em minutos (o alarme é medido a partir da meia-noite). */
const HORA_DO_ALARME_DO_DIA_TODO = 8 * 60;

/** "2026-12-18" → "20261218" */
const dataSemTracos = (data) => data.replaceAll('-', '');

/** @param {string} data @param {number} minutos @returns {string} "20261218T140000" (relógio de quem usa, sem fuso) */
const dataEHora = (data, minutos) =>
  `${dataSemTracos(data)}T${doisDigitos(Math.floor(minutos / 60))}${doisDigitos(minutos % 60)}00`;

/**
 * Começo e fim do compromisso, já separados em dia e minuto.
 * @param {import('./agenda.js').Compromisso} compromisso
 */
function limites(compromisso) {
  const { inicio, fim } = intervaloDoCompromisso(compromisso);
  return {
    diaInicial: dataDoNumero(Math.floor(inicio / 1440)),
    minutoInicial: inicio % 1440,
    diaFinal: dataDoNumero(Math.floor(fim / 1440)),
    minutoFinal: fim % 1440,
  };
}

/** @param {import('./agenda.js').Compromisso} compromisso */
const diaTodo = (compromisso) => compromisso.periodo === PERIODOS.DIA;

/** O dia seguinte ao último, que é como o calendário conta o fim de um evento de dia inteiro. */
function fimDoDiaTodo(compromisso) {
  return dataDoNumero(Math.floor(intervaloDoCompromisso(compromisso).fim / 1440) + 1);
}

/** @param {import('./agenda.js').Compromisso} compromisso @returns {string} */
function descricaoDoEvento(compromisso) {
  const linhas = [
    compromisso.cliente && `Cliente: ${compromisso.cliente}`,
    compromisso.telefone && `Telefone: ${compromisso.telefone}`,
    compromisso.observacao,
  ];
  return linhas.filter(Boolean).join('\n');
}

/**
 * Abre o Google Agenda com o evento já preenchido (a pessoa só confirma). Não precisa de login nem de chave.
 * @param {import('./agenda.js').Compromisso} compromisso
 * @returns {string}
 */
export function linkDoGoogleAgenda(compromisso) {
  const { diaInicial, minutoInicial, diaFinal, minutoFinal } = limites(compromisso);
  const datas = diaTodo(compromisso)
    ? `${dataSemTracos(diaInicial)}/${dataSemTracos(fimDoDiaTodo(compromisso))}`
    : `${dataEHora(diaInicial, minutoInicial)}/${dataEHora(diaFinal, minutoFinal)}`;
  const parametros = new URLSearchParams({
    action: 'TEMPLATE',
    text: compromisso.titulo,
    dates: datas,
    details: descricaoDoEvento(compromisso),
    location: compromisso.endereco,
  });
  return `https://calendar.google.com/calendar/render?${parametros.toString()}`;
}

/** @param {string} texto */
const escaparIcs = (texto) =>
  texto.replaceAll('\\', '\\\\').replaceAll(';', '\\;').replaceAll(',', '\\,').replaceAll(/\r?\n/g, '\\n');

/** Linhas de até 75 caracteres; a continuação começa com um espaço (regra do formato). */
function dobrarLinha(linha) {
  const partes = [];
  const letras = [...linha];
  for (let inicio = 0; inicio < letras.length; inicio += 70) partes.push(letras.slice(inicio, inicio + 70).join(''));
  return partes.join('\r\n ');
}

/** @param {Date} agora @returns {string} "20261218T140000Z" */
const carimboUtc = (agora) => agora.toISOString().replaceAll(/[-:]|\.\d{3}/g, '');

/**
 * Alarme do calendário: é ele que avisa com o app fechado. Mede a partir do começo do evento.
 * @param {import('./agenda.js').Compromisso} compromisso
 * @param {number} antecedencia minutos
 */
function alarme(compromisso, antecedencia) {
  const deslocamento = diaTodo(compromisso) ? HORA_DO_ALARME_DO_DIA_TODO - antecedencia : -antecedencia;
  const gatilho = `${deslocamento < 0 ? '-' : ''}PT${Math.abs(deslocamento)}M`;
  return ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Lembrete', `TRIGGER:${gatilho}`, 'END:VALARM'];
}

/**
 * @param {import('./agenda.js').Compromisso} compromisso
 * @param {{agora: Date, antecedencia: number}} opcoes
 * @returns {string[]}
 */
function eventoIcs(compromisso, { agora, antecedencia }) {
  const { diaInicial, minutoInicial, diaFinal, minutoFinal } = limites(compromisso);
  const horarios = diaTodo(compromisso)
    ? [
        `DTSTART;VALUE=DATE:${dataSemTracos(diaInicial)}`,
        `DTEND;VALUE=DATE:${dataSemTracos(fimDoDiaTodo(compromisso))}`,
      ]
    : [`DTSTART:${dataEHora(diaInicial, minutoInicial)}`, `DTEND:${dataEHora(diaFinal, minutoFinal)}`];
  return [
    'BEGIN:VEVENT',
    `UID:${compromisso.id}@orcamento-jardinagem`,
    `DTSTAMP:${carimboUtc(agora)}`,
    ...horarios,
    `SUMMARY:${escaparIcs(compromisso.titulo)}`,
    ...(compromisso.endereco ? [`LOCATION:${escaparIcs(compromisso.endereco)}`] : []),
    ...(descricaoDoEvento(compromisso) ? [`DESCRIPTION:${escaparIcs(descricaoDoEvento(compromisso))}`] : []),
    ...alarme(compromisso, antecedencia),
    'END:VEVENT',
  ];
}

/**
 * Arquivo de calendário (.ics) com os compromissos dados, cada um com um alarme.
 * @param {import('./agenda.js').Compromisso[]} compromissos
 * @param {{agora?: Date, antecedencia?: number}} [opcoes]  antecedencia: minutos antes do começo
 * @returns {string}
 */
export function gerarIcs(compromissos, { agora = new Date(), antecedencia = 60 } = {}) {
  const linhas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${NOME_DO_NEGOCIO}//Agenda//PT`,
    'CALSCALE:GREGORIAN',
    ...compromissos.flatMap((compromisso) => eventoIcs(compromisso, { agora, antecedencia })),
    'END:VCALENDAR',
  ];
  return `${linhas.map(dobrarLinha).join('\r\n')}\r\n`;
}

/** Rota até o endereço no Google Maps, ou '' sem endereço. @param {import('./agenda.js').Compromisso} compromisso */
export function linkDaRota(compromisso) {
  if (!compromisso.endereco) return '';
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(compromisso.endereco)}`;
}

/** @param {import('./agenda.js').Compromisso} compromisso @returns {string} ex.: "no dia 18/12, às 14:00" */
function descreverMomento(compromisso) {
  const dia = `no dia ${formatarDiaEMes(compromisso.data)}${compromisso.dias > 1 ? ` (${compromisso.dias} dias seguidos)` : ''}`;
  const periodos = { manha: 'pela manhã', tarde: 'à tarde', dia: 'durante o dia', hora: `às ${compromisso.hora}` };
  return `${dia}, ${periodos[compromisso.periodo]}`;
}

/** @param {import('./agenda.js').Compromisso} compromisso @returns {string} */
export function mensagemDeConfirmacao(compromisso) {
  const primeiroNome = compromisso.cliente.split(' ')[0];
  const saudacao = primeiroNome ? `Olá, ${primeiroNome}!` : 'Olá!';
  return (
    `${saudacao} Aqui é da ${NOME_DO_NEGOCIO}. Passando para confirmar o serviço (${compromisso.titulo}) ` +
    `${descreverMomento(compromisso)}. Se surgir algum imprevisto, é só me avisar. Obrigado!`
  );
}

/** Abre o WhatsApp com a confirmação; sem telefone válido, deixa escolher o contato. */
export function linkDeConfirmacaoNoWhatsApp(compromisso) {
  const numero = telefoneParaWhatsApp(compromisso.telefone);
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagemDeConfirmacao(compromisso))}`;
}
