/**
 * HTML da aba Salvos: filtros por situação e a lista de orçamentos.
 * Funções puras (testáveis no Node); todo texto variável passa por escaparHtml.
 */
import { NOMES_DOS_STATUS, ORDEM_DOS_STATUS, proximaAcao } from '../domain/status.js';
import { codigoDoOrcamento } from '../domain/historico.js';
import { formatarDiaEMes } from '../domain/agenda-datas.js';
import { formatarDataHora, formatarMoeda, formatarNumero } from '../shared/formatacao.js';
import { escaparHtml } from './html.js';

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
 * @param {{idAtual: string|null, existeAlgumSalvo: boolean, mostrarLucro?: boolean,
 *   agendados?: Record<string, string>}} opcoes  agendados: id do orçamento → próxima data marcada ("AAAA-MM-DD")
 * @returns {string}
 */
export function renderizarHistorico(registros, { idAtual, existeAlgumSalvo, mostrarLucro = false, agendados = {} }) {
  if (!registros.length) {
    const texto = existeAlgumSalvo ? 'Nenhum orçamento encontrado' : 'Nenhum orçamento salvo ainda';
    return `<p class="vazio">${texto}</p>`;
  }
  return registros
    .map((registro) =>
      renderizarCartao(registro, {
        atual: registro.id === idAtual,
        mostrarLucro,
        agendadoPara: agendados[registro.id],
      }),
    )
    .join('');
}

/**
 * Lucros logo abaixo do valor total. Só aparece para o Cristiano e em orçamentos salvos com o cálculo.
 * @param {import('../domain/lucro.js').Lucro|undefined} lucro
 */
function renderizarLucros(lucro) {
  if (!lucro) return '';
  const aviso = lucro.produtosSemCompra
    ? `<small>${lucro.produtosSemCompra} produto${lucro.produtosSemCompra === 1 ? '' : 's'} sem preço de compra</small>`
    : '';
  return `<span class="lucros" aria-label="Lucro">
          <span>Lucro serviços <strong>${escaparHtml(formatarMoeda(lucro.servicos))}</strong></span>
          <span>Lucro produtos <strong>${escaparHtml(formatarMoeda(lucro.produtos))}</strong></span>${aviso}
        </span>`;
}

/** @param {import('../domain/historico.js').RegistroDoHistorico} registro @param {string} status @param {string} [agendadoPara] */
function renderizarEtiquetas(registro, status, agendadoPara) {
  const agendado = agendadoPara
    ? `<span class="etiqueta agendado">Agendado ${escaparHtml(formatarDiaEMes(agendadoPara))}</span>`
    : '';
  return `<span class="etiquetas"><span class="etiqueta status-${escaparHtml(status)}">${NOMES_DOS_STATUS[status] ?? 'Não enviado'}</span>
    ${agendado}
    <span class="codigo">Código ${escaparHtml(codigoDoOrcamento(registro.id))}</span></span>`;
}

/**
 * @param {import('../domain/historico.js').RegistroDoHistorico} registro
 * @param {{atual: boolean, mostrarLucro: boolean, agendadoPara?: string}} opcoes
 */
function renderizarCartao(registro, { atual, mostrarLucro, agendadoPara }) {
  const id = escaparHtml(registro.id);
  const status = registro.status ?? 'salvo';
  const acao = proximaAcao(status);
  const botaoDaAcao = acao
    ? `<button type="button" class="ac" data-acao="status" data-id="${id}" data-status="${acao.status}">${acao.rotulo}</button>`
    : '';
  return `<li class="${atual ? 'cur' : ''}">
        <span class="n">${escaparHtml(registro.cliente || 'Sem nome')}</span>
        <span class="v">${escaparHtml(formatarMoeda(registro.total))}</span>
        ${mostrarLucro ? renderizarLucros(registro.lucro) : ''}
        <span class="d">${escaparHtml(registro.endereco || 'Sem endereço')} · ${escaparHtml(formatarDataHora(registro.salvoEm))}</span>
        <span class="d">${escaparHtml(formatarNumero(registro.areaTotal))} m² · ${escaparHtml(registro.resumoDosServicos || '—')}</span>
        ${renderizarEtiquetas(registro, status, agendadoPara)}
        <div class="b${acao ? '' : ' so-um'}">
          ${botaoDaAcao}
          <button type="button" class="ab" data-acao="abrir" data-id="${id}">Abrir / reenviar</button>
        </div>
        <div class="b2">
          ${seletorDeStatus(id, status)}
          <button type="button" class="ap" data-acao="apagar" data-id="${id}">Apagar</button>
        </div>
        <div class="b3"><button type="button" class="ap" data-acao="agendar" data-id="${id}">${agendadoPara ? 'Agendar outro dia' : 'Agendar'}</button></div>
      </li>`;
}
