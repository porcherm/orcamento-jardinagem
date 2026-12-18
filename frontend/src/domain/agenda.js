/**
 * Compromissos da agenda: um dia (ou vários) em que o Cristiano tem algo a fazer, ligado a um orçamento
 * ou avulso (ex.: visita para medir o terreno). Funções puras: recebem a lista e devolvem uma nova.
 *
 * Um orçamento pode ter vários compromissos (serviço em dois dias, volta para dar manutenção).
 * Não existe uma situação "Agendado" no orçamento: a agenda é um complemento e não mexe nas regras das situações.
 */
import { ehData, ehHora, horaDosMinutos, minutosDaHora, numeroDoDia, somarDias } from './agenda-datas.js';

export const PERIODOS = Object.freeze({ HORA: 'hora', MANHA: 'manha', TARDE: 'tarde', DIA: 'dia' });
export const NOMES_DOS_PERIODOS = Object.freeze({
  hora: 'Horário exato',
  manha: 'Manhã',
  tarde: 'Tarde',
  dia: 'Dia todo',
});
export const DURACAO_PADRAO = 60;
export const LIMITE_DE_COMPROMISSOS = 500;
export const MAXIMO_DE_DIAS = 30;

/** Horário de cada período, em minutos desde a meia-noite, para avisar de conflito e montar o calendário. */
const JANELAS = Object.freeze({ manha: [8 * 60, 12 * 60], tarde: [13 * 60, 17 * 60], dia: [8 * 60, 17 * 60] });

/**
 * @typedef {Object} Compromisso
 * @property {string} id
 * @property {string} titulo         o que vai ser feito
 * @property {string} cliente
 * @property {string} endereco
 * @property {string} telefone
 * @property {string} observacao
 * @property {string|null} orcamentoId  null quando é avulso
 * @property {string} data           primeiro dia, "AAAA-MM-DD"
 * @property {number} dias           quantos dias seguidos (1 a 30)
 * @property {string} periodo        um dos valores de PERIODOS
 * @property {string} hora           "HH:MM", só quando o período é "hora"
 * @property {number} duracao        minutos, só quando o período é "hora"
 * @property {boolean} feito
 * @property {number} criadoEm       timestamp
 * @property {number} salvoEm        timestamp
 */

/** @param {number} [agora] @returns {string} */
export const gerarIdDeCompromisso = (agora = Date.now()) =>
  `cmp-${agora.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/** @param {unknown} valor @param {number} maximo */
const texto = (valor, maximo) => (typeof valor === 'string' ? valor.trim().slice(0, maximo) : '');

/** @param {unknown} valor @param {number} minimo @param {number} maximo @param {number} padrao */
function inteiroEntre(valor, minimo, maximo, padrao) {
  const numero = Math.trunc(Number(valor));
  return Number.isFinite(numero) && numero >= minimo && numero <= maximo ? numero : padrao;
}

/** @param {unknown} valor */
const numeroOuZero = (valor) => (typeof valor === 'number' && Number.isFinite(valor) ? valor : 0);

/** @param {any} entrada */
function periodoEHora(entrada) {
  const pedido = Object.values(PERIODOS).includes(entrada.periodo) ? entrada.periodo : PERIODOS.DIA;
  const comHora = pedido === PERIODOS.HORA && ehHora(entrada.hora);
  // Horário exato sem a hora não tem como existir: vira o dia todo.
  return { periodo: pedido === PERIODOS.HORA && !comHora ? PERIODOS.DIA : pedido, comHora };
}

/**
 * Confere e completa o que veio da tela ou do armazenamento. Devolve null se não dá para aproveitar.
 * @param {any} entrada
 * @returns {Compromisso|null}
 */
export function normalizarCompromisso(entrada) {
  if (!entrada || typeof entrada.id !== 'string' || !ehData(entrada.data)) return null;
  const { periodo, comHora } = periodoEHora(entrada);
  const cliente = texto(entrada.cliente, 80);
  return {
    id: entrada.id,
    titulo: texto(entrada.titulo, 80) || cliente || 'Compromisso',
    cliente,
    endereco: texto(entrada.endereco, 120),
    telefone: texto(entrada.telefone, 30),
    observacao: texto(entrada.observacao, 300),
    orcamentoId: typeof entrada.orcamentoId === 'string' && entrada.orcamentoId ? entrada.orcamentoId : null,
    data: entrada.data,
    dias: inteiroEntre(entrada.dias, 1, MAXIMO_DE_DIAS, 1),
    periodo,
    hora: comHora ? entrada.hora : '',
    duracao: inteiroEntre(entrada.duracao, 15, 1440, DURACAO_PADRAO),
    feito: entrada.feito === true,
    criadoEm: numeroOuZero(entrada.criadoEm),
    salvoEm: numeroOuZero(entrada.salvoEm),
  };
}

/**
 * Lista vinda do armazenamento ou da nuvem: descarta o que está quebrado e põe na ordem do calendário.
 * @param {unknown} salvo
 * @returns {Compromisso[]}
 */
export function normalizarCompromissos(salvo) {
  if (!Array.isArray(salvo)) return [];
  return ordenarCompromissos(salvo.map(normalizarCompromisso).filter((item) => item !== null));
}

/**
 * Mensagem para a tela quando falta algo, ou '' quando pode salvar.
 * @param {Record<string, any>} campos
 * @returns {string}
 */
export function validarCompromisso(campos) {
  if (!ehData(campos.data)) return 'Escolha a data.';
  if (!texto(campos.titulo, 80) && !campos.orcamentoId) return 'Escreva o que vai ser feito.';
  if (campos.periodo === PERIODOS.HORA && !ehHora(campos.hora)) return 'Escolha o horário.';
  return '';
}

/** Início e fim do compromisso em minutos desde 1970 (dias × 1440 + minuto do dia). */
export function intervaloDoCompromisso(compromisso) {
  const [inicioDoDia, fimDoDia] = JANELAS[compromisso.periodo] ?? [0, 0];
  const comHora = compromisso.periodo === PERIODOS.HORA;
  const minutoInicial = comHora ? minutosDaHora(compromisso.hora) : inicioDoDia;
  const minutoFinal = comHora ? minutoInicial + compromisso.duracao : fimDoDia;
  const primeiro = numeroDoDia(compromisso.data);
  return { inicio: primeiro * 1440 + minutoInicial, fim: (primeiro + compromisso.dias - 1) * 1440 + minutoFinal };
}

/** Minuto do dia em que o compromisso começa (a hora marcada ou o começo do período). */
export const minutoInicialDoDia = (compromisso) => intervaloDoCompromisso(compromisso).inicio % 1440;

/** @param {Compromisso} compromisso @returns {string[]} todos os dias que o compromisso ocupa */
export const diasDoCompromisso = (compromisso) =>
  Array.from({ length: compromisso.dias }, (_, indice) => somarDias(compromisso.data, indice));

/** @param {Compromisso} compromisso @returns {string} */
export const ultimoDia = (compromisso) => somarDias(compromisso.data, compromisso.dias - 1);

/** @param {Compromisso[]} lista @returns {Compromisso[]} */
export function ordenarCompromissos(lista) {
  return [...lista].sort(
    (um, outro) =>
      intervaloDoCompromisso(um).inicio - intervaloDoCompromisso(outro).inicio || um.titulo.localeCompare(outro.titulo),
  );
}

/** Põe o compromisso na lista: troca o que tiver o mesmo id ou acrescenta. */
export function salvarCompromisso(lista, compromisso, limite = LIMITE_DE_COMPROMISSOS) {
  const semEle = lista.filter((item) => item.id !== compromisso.id);
  return ordenarCompromissos([...semEle, compromisso]).slice(0, limite);
}

export const apagarCompromisso = (lista, id) => lista.filter((item) => item.id !== id);

/** @param {Compromisso[]} lista @param {string} id @param {boolean} feito @param {number} [agora] */
export const marcarFeito = (lista, id, feito, agora = Date.now()) =>
  lista.map((item) => (item.id === id ? { ...item, feito, salvoEm: agora } : item));

/**
 * Outros compromissos em aberto que se sobrepõem a este (mesmo dia e horário, ou períodos que se cruzam).
 * @param {Compromisso[]} lista
 * @param {Compromisso} candidato
 * @returns {Compromisso[]}
 */
export function encontrarConflitos(lista, candidato) {
  const dele = intervaloDoCompromisso(candidato);
  return lista.filter((item) => {
    if (item.feito || item.id === candidato.id) return false;
    const outro = intervaloDoCompromisso(item);
    return dele.inicio < outro.fim && outro.inicio < dele.fim;
  });
}

/** @param {Compromisso} compromisso @returns {string} ex.: "14:00", "Manhã · 2 dias" */
export function descreverQuando(compromisso) {
  const base = compromisso.periodo === PERIODOS.HORA ? compromisso.hora : NOMES_DOS_PERIODOS[compromisso.periodo];
  return compromisso.dias > 1 ? `${base} · ${compromisso.dias} dias` : base;
}

/** @param {Compromisso} compromisso @returns {string} ex.: "14:00 às 15:00" ou "Manhã" */
export function descreverHorario(compromisso) {
  if (compromisso.periodo !== PERIODOS.HORA) return NOMES_DOS_PERIODOS[compromisso.periodo];
  const inicio = minutosDaHora(compromisso.hora);
  return `${compromisso.hora} às ${horaDosMinutos((inicio + compromisso.duracao) % 1440)}`;
}

/** Em aberto, do mais próximo ao mais distante. @param {Compromisso[]} lista */
export const emAberto = (lista) => lista.filter((item) => !item.feito);

/** Ainda não foram feitos e o último dia já passou. @param {Compromisso[]} lista @param {string} hoje */
export const atrasados = (lista, hoje) => emAberto(lista).filter((item) => ultimoDia(item) < hoje);

/** Em aberto e de hoje em diante (inclui o que está acontecendo em vários dias). */
export const proximos = (lista, hoje) => emAberto(lista).filter((item) => ultimoDia(item) >= hoje);

/** Os últimos feitos, do mais recente ao mais antigo. */
export const concluidos = (lista, quantos = 10) =>
  lista
    .filter((item) => item.feito)
    .sort((um, outro) => outro.salvoEm - um.salvoEm)
    .slice(0, quantos);

/** @param {Compromisso[]} lista @returns {{data: string, itens: Compromisso[]}[]} pelo primeiro dia de cada um */
export function agruparPorDia(lista) {
  const grupos = new Map();
  for (const item of lista) grupos.set(item.data, [...(grupos.get(item.data) ?? []), item]);
  return [...grupos].map(([data, itens]) => ({ data, itens }));
}

/** Dias que têm algo em aberto, para os pontinhos do mês. @returns {Set<string>} */
export function diasComCompromisso(lista) {
  return new Set(emAberto(lista).flatMap(diasDoCompromisso));
}

/** Tudo que acontece num dia, inclusive o que começou antes e segue (serviço de vários dias). */
export const doDia = (lista, data) => lista.filter((item) => item.data <= data && data <= ultimoDia(item));

/** @param {Compromisso[]} lista @param {string} orcamentoId */
export const emAbertoDoOrcamento = (lista, orcamentoId) =>
  emAberto(lista).filter((item) => item.orcamentoId === orcamentoId);

/** A data do primeiro compromisso em aberto de cada orçamento: {orcamentoId: "AAAA-MM-DD"}. */
export function proximaDataPorOrcamento(lista, hoje) {
  /** @type {Record<string, string>} */
  const datas = {};
  for (const item of proximos(lista, hoje)) {
    if (item.orcamentoId && !datas[item.orcamentoId]) datas[item.orcamentoId] = item.data > hoje ? item.data : hoje;
  }
  return datas;
}
