/**
 * HTML da aba Rendimentos: resumo do mês e as listas de quem falta pagar e do que já entrou.
 * Funções puras (testáveis no Node); todo texto variável passa por escaparHtml.
 */
import { NOMES_DOS_STATUS, STATUS, proximaAcao } from '../domain/status.js';
import { formatarMoeda } from '../shared/formatacao.js';
import { escaparHtml } from './html.js';

const formatadorDeDia = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });

const formatadorDoMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });

/** @param {{ano: number, mes: number}} periodo @returns {string} ex.: "Dezembro de 2026" */
export function nomeDoMes({ ano, mes }) {
  const nome = formatadorDoMes.format(new Date(ano, mes, 1));
  return nome.charAt(0).toUpperCase() + nome.slice(1);
}

/** @param {number} quantidade */
const orcamentos = (quantidade) => `${quantidade} orçamento${quantidade === 1 ? '' : 's'}`;

// Espaço comum depois do "R$" (o Intl põe um que não quebra): num cartão estreito,
// um valor alto desce para a linha de baixo em vez de vazar do cartão.
/** @param {number} valor */
export const formatarSoma = (valor) => formatarMoeda(valor).replace(/\u00a0/, ' ');

/**
 * @param {import('../domain/resumo.js').ResumoDoMes} resumo
 * @param {{ano: number, mes: number}} periodo
 * @returns {string}
 */
export function renderizarResumo(resumo, periodo) {
  const taxa = resumo.taxaDeAprovacao === null ? '' : ` · ${resumo.taxaDeAprovacao}% aprovados`;
  const numero = (chave, rotulo, soma, detalhe) => `<div class="numero${chave === 'recebido' ? ' destaque' : ''}">
      <dt>${rotulo}</dt><dd data-numero="${chave}">${escaparHtml(formatarSoma(soma.valor))}</dd><small>${escaparHtml(detalhe)}</small></div>`;
  return `<div class="mes-nav">
      <button type="button" data-mudar-mes="-1" aria-label="Mês anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
      <h2 id="titulo-resumo" tabindex="-1">${escaparHtml(nomeDoMes(periodo))}</h2>
      <button type="button" data-mudar-mes="1" aria-label="Próximo mês"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
    </div>
    <dl class="numeros">
      ${numero('orcado', 'Orçado', resumo.orcado, orcamentos(resumo.orcado.quantidade) + taxa)}
      ${numero('aprovado', 'Aprovado', resumo.aprovado, orcamentos(resumo.aprovado.quantidade))}
      ${numero('recebido', 'Recebido', resumo.recebido, orcamentos(resumo.recebido.quantidade))}
      ${numero('aReceber', 'A receber', resumo.aReceber, `${orcamentos(resumo.aReceber.quantidade)}, de todos os meses`)}
    </dl>`;
}

/**
 * @param {import('../domain/historico.js').RegistroDoHistorico[]} registros
 * @param {'a-receber'|'recebidos'} tipo
 * @returns {string}
 */
export function renderizarListaDeRendimentos(registros, tipo) {
  if (!registros.length) {
    const texto = tipo === 'a-receber' ? 'Nada a receber, tudo em dia.' : 'Nenhum pagamento neste mês.';
    return `<li class="vazio-li"><p class="vazio">${texto}</p></li>`;
  }
  return registros.map((registro) => renderizarLinha(registro, tipo)).join('');
}

/** @param {import('../domain/historico.js').RegistroDoHistorico} registro @param {'a-receber'|'recebidos'} tipo */
function renderizarLinha(registro, tipo) {
  const status = registro.status;
  const data = registro.datas?.[status];
  const quando = data ? ` em ${escaparHtml(formatadorDeDia.format(new Date(data)))}` : '';
  const acao = tipo === 'a-receber' ? proximaAcao(status) : null;
  const botao = acao
    ? `<div class="b so-um"><button type="button" class="ac" data-acao="status" data-id="${escaparHtml(registro.id)}" data-status="${acao.status}">${acao.rotulo}</button></div>`
    : '';
  return `<li>
        <span class="n">${escaparHtml(registro.cliente || 'Sem nome')}</span>
        <span class="v">${escaparHtml(formatarMoeda(registro.total))}</span>
        <span class="etiquetas"><span class="etiqueta status-${escaparHtml(status)}">${NOMES_DOS_STATUS[status] ?? ''}${quando}</span>
          ${status === STATUS.APROVADO ? '<span class="codigo">serviço ainda não feito</span>' : ''}</span>
        ${botao}
      </li>`;
}
