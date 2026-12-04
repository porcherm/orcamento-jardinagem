/**
 * HTML da aba Salvos: resumo do mês, filtros por situação e a lista de orçamentos.
 * Funções puras (testáveis no Node); todo texto variável passa por escaparHtml.
 */
import { NOMES_DOS_STATUS, ORDEM_DOS_STATUS, proximaAcao } from '../domain/status.js';
import { codigoDoOrcamento } from '../domain/historico.js';
import { formatarDataHora, formatarMoeda, formatarNumero } from '../shared/formatacao.js';
import { escaparHtml } from './html.js';

const formatadorDoMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });

/** @param {{ano: number, mes: number}} periodo @returns {string} ex.: "Dezembro de 2026" */
export function nomeDoMes({ ano, mes }) {
  const nome = formatadorDoMes.format(new Date(ano, mes, 1));
  return nome.charAt(0).toUpperCase() + nome.slice(1);
}

/** @param {number} quantidade */
const orcamentos = (quantidade) => `${quantidade} orçamento${quantidade === 1 ? '' : 's'}`;

/**
 * @param {import('../domain/resumo.js').ResumoDoMes} resumo
 * @param {{ano: number, mes: number}} periodo
 * @returns {string}
 */
export function renderizarResumo(resumo, periodo) {
  const taxa = resumo.taxaDeAprovacao === null ? '' : ` · ${resumo.taxaDeAprovacao}% aprovados`;
  const numero = (rotulo, soma, detalhe, classe = '') => `<div class="numero ${classe}">
      <dt>${rotulo}</dt><dd>${escaparHtml(formatarMoeda(soma.valor))}</dd><small>${escaparHtml(detalhe)}</small></div>`;
  return `<div class="mes-nav">
      <button type="button" data-mudar-mes="-1" aria-label="Mês anterior">‹</button>
      <h2 id="titulo-resumo" tabindex="-1">${escaparHtml(nomeDoMes(periodo))}</h2>
      <button type="button" data-mudar-mes="1" aria-label="Próximo mês">›</button>
    </div>
    <dl class="numeros">
      ${numero('Orçado', resumo.orcado, orcamentos(resumo.orcado.quantidade) + taxa)}
      ${numero('Aprovado', resumo.aprovado, orcamentos(resumo.aprovado.quantidade))}
      ${numero('Recebido', resumo.recebido, orcamentos(resumo.recebido.quantidade), 'destaque')}
      ${numero('A receber', resumo.aReceber, `${orcamentos(resumo.aReceber.quantidade)}, de todos os meses`)}
    </dl>`;
}

/**
 * @param {Record<string, number>} contagem  de contarPorStatus
 * @param {string} filtroAtual
 * @returns {string}
 */
export function renderizarFiltros(contagem, filtroAtual) {
  return ['todos', ...ORDEM_DOS_STATUS]
    .map((filtro) => {
      const nome = filtro === 'todos' ? 'Todos' : NOMES_DOS_STATUS[filtro];
      return `<button type="button" data-filtro="${filtro}" aria-pressed="${filtro === filtroAtual}">${nome} <span>${contagem[filtro] ?? 0}</span></button>`;
    })
    .join('');
}

/** @param {string} id @param {string} atual */
function seletorDeStatus(id, atual) {
  const opcoes = ORDEM_DOS_STATUS.map(
    (status) => `<option value="${status}"${status === atual ? ' selected' : ''}>${NOMES_DOS_STATUS[status]}</option>`,
  ).join('');
  return `<label class="mudar">Situação <select data-mudar-status="${id}">${opcoes}</select></label>`;
}

/**
 * @param {import('../domain/historico.js').RegistroDoHistorico[]} registros  Já filtrados.
 * @param {{idAtual: string|null, existeAlgumSalvo: boolean}} opcoes
 * @returns {string}
 */
export function renderizarHistorico(registros, { idAtual, existeAlgumSalvo }) {
  if (!registros.length) {
    const texto = existeAlgumSalvo ? 'Nenhum orçamento encontrado.' : 'Nenhum orçamento salvo ainda.';
    return `<p class="vazio">${texto}</p>`;
  }
  return registros.map((registro) => renderizarCartao(registro, registro.id === idAtual)).join('');
}

/** @param {import('../domain/historico.js').RegistroDoHistorico} registro @param {boolean} atual */
function renderizarCartao(registro, atual) {
  const id = escaparHtml(registro.id);
  const status = registro.status ?? 'salvo';
  const acao = proximaAcao(status);
  const botaoDaAcao = acao
    ? `<button type="button" class="ac" data-acao="status" data-id="${id}" data-status="${acao.status}">${acao.rotulo}</button>`
    : '';
  return `<li class="${atual ? 'cur' : ''}">
        <span class="n">${escaparHtml(registro.cliente || 'Sem nome')}</span>
        <span class="v">${escaparHtml(formatarMoeda(registro.total))}</span>
        <span class="d">${escaparHtml(registro.endereco || 'Sem endereço')} · ${escaparHtml(formatarDataHora(registro.salvoEm))}</span>
        <span class="d">${escaparHtml(formatarNumero(registro.areaTotal))} m² · ${escaparHtml(registro.resumoDosServicos || '—')}</span>
        <span class="etiquetas"><span class="etiqueta status-${escaparHtml(status)}">${NOMES_DOS_STATUS[status] ?? 'Não enviado'}</span>
          <span class="codigo">Código ${escaparHtml(codigoDoOrcamento(registro.id))}</span></span>
        <div class="b${acao ? '' : ' so-um'}">
          ${botaoDaAcao}
          <button type="button" class="ab" data-acao="abrir" data-id="${id}">Abrir / reenviar</button>
        </div>
        <div class="b2">
          ${seletorDeStatus(id, status)}
          <button type="button" class="ap" data-acao="apagar" data-id="${id}">Apagar</button>
        </div>
      </li>`;
}
