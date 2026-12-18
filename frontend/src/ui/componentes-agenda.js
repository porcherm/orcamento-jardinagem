/**
 * HTML da aba Agenda: lista de compromissos, mês e avisos. Funções puras (testáveis no Node);
 * todo texto variável passa por escaparHtml.
 */
import { NOMES_DOS_DIAS_CURTOS, nomeDoMes, rotuloDoDia } from '../domain/agenda-datas.js';
import { agruparPorDia, descreverHorario, descreverQuando } from '../domain/agenda.js';
import { codigoDoOrcamento } from '../domain/historico.js';
import { escaparHtml } from './html.js';

/**
 * @typedef {import('../domain/agenda.js').Compromisso} Compromisso
 * @typedef {Object} OpcoesDoCartao
 * @property {string} hoje
 * @property {boolean} atrasado
 * @property {string[]} conflitos  títulos dos compromissos que batem com este horário
 */

/** @param {string} acao @param {string} id @param {string} rotulo @param {string} [classe] */
const botao = (acao, id, rotulo, classe = 'ap') =>
  `<button type="button" class="${classe}" data-agenda-acao="${acao}" data-id="${escaparHtml(id)}">${rotulo}</button>`;

/** @param {Compromisso} compromisso */
function linhaDeContato(compromisso) {
  return [compromisso.cliente, compromisso.endereco, compromisso.telefone].filter(Boolean).map(escaparHtml).join(' · ');
}

/** @param {Compromisso} compromisso @param {OpcoesDoCartao} opcoes */
function etiquetas(compromisso, { atrasado, conflitos }) {
  const marcas = [];
  if (atrasado) marcas.push('<span class="etiqueta alerta">Atrasado</span>');
  if (conflitos.length) {
    marcas.push(`<span class="etiqueta alerta">Mesmo horário que ${escaparHtml(conflitos.join(', '))}</span>`);
  }
  if (compromisso.orcamentoId) {
    marcas.push(`<span class="codigo">Orçamento ${escaparHtml(codigoDoOrcamento(compromisso.orcamentoId))}</span>`);
  }
  return marcas.length ? `<span class="etiquetas">${marcas.join('')}</span>` : '';
}

/**
 * @param {Compromisso} compromisso
 * @param {OpcoesDoCartao} opcoes
 */
export function renderizarCompromisso(compromisso, opcoes) {
  const { id, feito } = compromisso;
  const contato = linhaDeContato(compromisso);
  const acoes = feito
    ? `<div class="b">${botao('reabrir', id, 'Reabrir', 'ab')}${botao('apagar', id, 'Apagar')}</div>`
    : `<div class="b">${botao('feito', id, 'Marcar como feito', 'ac')}${botao('remarcar', id, 'Remarcar', 'ab')}</div>
        <div class="b3">${botao('rota', id, 'Rota')}${botao('confirmar', id, 'Confirmar no WhatsApp')}</div>
        <div class="b3">${botao('google', id, 'Google Agenda')}${botao('apagar', id, 'Apagar')}</div>`;
  return `<li class="compromisso${feito ? ' concluido' : ''}" data-compromisso="${escaparHtml(id)}">
        <span class="n">${escaparHtml(compromisso.titulo)}</span>
        <span class="v">${escaparHtml(descreverQuando(compromisso))}</span>
        ${contato ? `<span class="d">${contato}</span>` : ''}
        <span class="d">${escaparHtml(descreverHorario(compromisso))}${compromisso.observacao ? ` · ${escaparHtml(compromisso.observacao)}` : ''}</span>
        ${etiquetas(compromisso, opcoes)}
        ${acoes}
      </li>`;
}

/**
 * Atrasados primeiro, depois um bloco por dia.
 * @param {{atrasados: Compromisso[], proximos: Compromisso[], hoje: string,
 *   conflitosDe: (compromisso: Compromisso) => string[]}} dados
 * @returns {string}
 */
export function renderizarProximos({ atrasados, proximos, hoje, conflitosDe }) {
  if (!atrasados.length && !proximos.length) return '<p class="vazio">Nenhum compromisso marcado.</p>';
  const cartao = (compromisso, atrasado) =>
    renderizarCompromisso(compromisso, { hoje, atrasado, conflitos: conflitosDe(compromisso) });
  const blocoDosAtrasados = atrasados.length
    ? `<h3 class="dia-da-agenda atrasado">Atrasados</h3><ul class="historico">${atrasados.map((item) => cartao(item, true)).join('')}</ul>`
    : '';
  const blocos = agruparPorDia(proximos).map(
    ({ data, itens }) =>
      `<h3 class="dia-da-agenda">${escaparHtml(rotuloDoDia(data, hoje))}</h3><ul class="historico">${itens.map((item) => cartao(item, false)).join('')}</ul>`,
  );
  return blocoDosAtrasados + blocos.join('');
}

/**
 * Compromissos de um dia só, para a visão do mês.
 * @param {{data: string, hoje: string, itens: Compromisso[], conflitosDe: (compromisso: Compromisso) => string[]}} dados
 */
export function renderizarDia({ data, hoje, itens, conflitosDe }) {
  const titulo = `<h3 class="dia-da-agenda">${escaparHtml(rotuloDoDia(data, hoje))}</h3>`;
  if (!itens.length) return `${titulo}<p class="vazio">Nada marcado neste dia.</p>`;
  const cartoes = itens.map((item) =>
    renderizarCompromisso(item, { hoje, atrasado: false, conflitos: conflitosDe(item) }),
  );
  return `${titulo}<ul class="historico">${cartoes.join('')}</ul>`;
}

/**
 * @param {Compromisso[]} concluidos
 * @param {string} hoje
 */
export function renderizarConcluidos(concluidos, hoje) {
  if (!concluidos.length) return '';
  const cartoes = concluidos.map((item) => renderizarCompromisso(item, { hoje, atrasado: false, conflitos: [] }));
  return `<details class="categoria concluidos"><summary>Concluídos recentes <span>${concluidos.length}</span></summary>
      <ul class="historico">${cartoes.join('')}</ul></details>`;
}

/**
 * Mês com um pontinho nos dias que têm compromisso em aberto.
 * @param {{ano: number, mes: number, semanas: {data: string, doMes: boolean}[][], comCompromisso: Set<string>,
 *   hoje: string, selecionado: string}} dados
 */
export function renderizarMes({ ano, mes, semanas, comCompromisso, hoje, selecionado }) {
  const cabecalho = NOMES_DOS_DIAS_CURTOS.map((nome) => `<span class="dia-semana">${nome}</span>`).join('');
  const celulas = semanas
    .flat()
    .map(({ data, doMes }) => {
      const classes = ['dia', doMes ? '' : 'fora', data === hoje ? 'hoje' : '', comCompromisso.has(data) ? 'tem' : '']
        .filter(Boolean)
        .join(' ');
      const rotulo = `${rotuloDoDia(data, hoje)}${comCompromisso.has(data) ? ', com compromisso' : ''}`;
      return `<button type="button" class="${classes}" data-dia="${data}" aria-pressed="${data === selecionado}" aria-label="${escaparHtml(rotulo)}">${Number(data.slice(8))}</button>`;
    })
    .join('');
  return `<div class="mes-nav">
      <button type="button" data-mes="-1" aria-label="Mês anterior">‹</button>
      <strong>${escaparHtml(nomeDoMes(ano, mes))}</strong>
      <button type="button" data-mes="1" aria-label="Próximo mês">›</button>
    </div>
    <div class="grade-do-mes">${cabecalho}${celulas}</div>`;
}
