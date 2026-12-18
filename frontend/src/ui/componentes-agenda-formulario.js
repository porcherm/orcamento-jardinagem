/**
 * HTML do formulário de compromisso (novo ou remarcar). Função pura; texto variável passa por escaparHtml.
 * Campo de número é texto com teclado numérico (nunca type="number"); data e hora usam os seletores do aparelho.
 */
import { DURACAO_PADRAO, NOMES_DOS_PERIODOS, PERIODOS } from '../domain/agenda.js';
import { codigoDoOrcamento } from '../domain/historico.js';
import { escaparHtml } from './html.js';

/**
 * @typedef {Object} ValoresDoFormulario
 * @property {string} [id]            só ao remarcar
 * @property {string} orcamentoId     '' = avulso
 * @property {string} titulo
 * @property {string} cliente
 * @property {string} endereco
 * @property {string} telefone
 * @property {string} observacao
 * @property {string} data
 * @property {number|string} dias
 * @property {string} periodo
 * @property {string} hora
 * @property {number|string} duracao
 */

/** @returns {ValoresDoFormulario} */
export const criarValoresVazios = () => ({
  orcamentoId: '',
  titulo: '',
  cliente: '',
  endereco: '',
  telefone: '',
  observacao: '',
  data: '',
  dias: 1,
  periodo: PERIODOS.HORA,
  hora: '08:00',
  duracao: DURACAO_PADRAO,
});

/** @param {import('../domain/historico.js').RegistroDoHistorico[]} orcamentos @param {string} atual */
function opcoesDeOrcamento(orcamentos, atual) {
  const opcoes = orcamentos.map((registro) => {
    const nome = `${registro.cliente || 'Sem nome'}${registro.endereco ? ` · ${registro.endereco}` : ''} · ${codigoDoOrcamento(registro.id)}`;
    return `<option value="${escaparHtml(registro.id)}"${registro.id === atual ? ' selected' : ''}>${escaparHtml(nome)}</option>`;
  });
  return `<option value="">Sem orçamento (compromisso avulso)</option>${opcoes.join('')}`;
}

/** @param {string} atual */
function opcoesDePeriodo(atual) {
  return Object.values(PERIODOS)
    .map(
      (periodo) =>
        `<option value="${periodo}"${periodo === atual ? ' selected' : ''}>${NOMES_DOS_PERIODOS[periodo]}</option>`,
    )
    .join('');
}

/**
 * @param {string} campo
 * @param {string} rotulo
 * @param {string|number} valor
 * @param {string} [atributos]
 */
function campoDeTexto(campo, rotulo, valor, atributos = '') {
  return `<div><label for="ag-${campo}">${rotulo}</label>
      <input id="ag-${campo}" data-campo="${campo}" type="text" autocomplete="off" value="${escaparHtml(valor)}" ${atributos}></div>`;
}

/**
 * @param {ValoresDoFormulario} valores
 * @param {import('../domain/historico.js').RegistroDoHistorico[]} orcamentos  os que podem receber compromisso
 */
export function renderizarFormulario(valores, orcamentos) {
  const comHora = valores.periodo === PERIODOS.HORA;
  return `<h3 class="dia-da-agenda">${valores.id ? 'Remarcar compromisso' : 'Novo compromisso'}</h3>
    <div class="campos">
      <div><label for="ag-orcamentoId">Orçamento</label>
        <select id="ag-orcamentoId" data-campo="orcamentoId">${opcoesDeOrcamento(orcamentos, valores.orcamentoId)}</select></div>
      ${campoDeTexto('titulo', 'O que vai ser feito', valores.titulo, 'placeholder="Ex.: Corte de grama, visita para medir"')}
      <div class="dupla">
        ${campoDeTexto('cliente', 'Cliente', valores.cliente)}
        ${campoDeTexto('telefone', 'Telefone / WhatsApp', valores.telefone, 'inputmode="tel"')}
      </div>
      ${campoDeTexto('endereco', 'Endereço (para a rota)', valores.endereco, 'placeholder="Rua, número, bairro"')}
      <div class="dupla">
        <div><label for="ag-data">Dia</label>
          <input id="ag-data" data-campo="data" type="date" value="${escaparHtml(valores.data)}"></div>
        ${campoDeTexto('dias', 'Quantos dias', valores.dias, 'inputmode="numeric"')}
      </div>
      <div class="dupla">
        <div><label for="ag-periodo">Quando</label>
          <select id="ag-periodo" data-campo="periodo">${opcoesDePeriodo(valores.periodo)}</select></div>
        <div data-so-com-hora${comHora ? '' : ' hidden'}><label for="ag-hora">Horário</label>
          <input id="ag-hora" data-campo="hora" type="time" value="${escaparHtml(valores.hora)}"></div>
      </div>
      <div data-so-com-hora${comHora ? '' : ' hidden'}>
        ${campoDeTexto('duracao', 'Duração (minutos)', valores.duracao, 'inputmode="numeric"')}
      </div>
      <div><label for="ag-observacao">Observação</label>
        <textarea id="ag-observacao" data-campo="observacao" rows="2">${escaparHtml(valores.observacao)}</textarea></div>
      <p class="nota" id="ag-aviso" role="status"></p>
      <div class="dupla">
        <button type="button" class="btn principal" data-agenda-form="salvar">${valores.id ? 'Salvar mudança' : 'Agendar'}</button>
        <button type="button" class="btn contorno" data-agenda-form="cancelar">Cancelar</button>
      </div>
    </div>`;
}
