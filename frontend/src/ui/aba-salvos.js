/**
 * Aba Salvos: filtros por situação, busca e a lista com as ações de cada orçamento.
 * As regras ficam em domain/ (status, resumo, histórico); aqui só se liga a tela a elas.
 */
import * as Historico from '../domain/historico.js';
import { renderizarFiltros, renderizarHistorico } from './componentes-salvos.js';

/**
 * @typedef {import('../domain/historico.js').RegistroDoHistorico} Registro
 * @typedef {Object} DependenciasDaAba
 * @property {() => Registro[]} obterHistorico
 * @property {() => string|null} obterIdAtual
 * @property {() => boolean} mostrarLucro  só o Cristiano vê o lucro
 * @property {(id: string) => void} aoAbrir
 * @property {() => Record<string, string>} obterAgendados  id do orçamento → próxima data marcada na agenda
 * @property {(id: string) => void} aoAgendar
 * @property {(id: string) => void} aoApagar
 * @property {(id: string, status: string) => void} aoMudarStatus
 */

/**
 * @param {import('./tela.js').Tela} tela
 * @param {DependenciasDaAba} dependencias
 */
export function criarAbaSalvos(tela, dependencias) {
  let filtro = 'todos';

  function desenhar() {
    const historico = dependencias.obterHistorico();
    tela.filtrosStatus.innerHTML = renderizarFiltros(Historico.contarPorStatus(historico), filtro);
    tela.contagemHistorico.textContent = historico.length ? `· ${historico.length}` : '';
    const limite = Historico.avisoDeLimite(historico.length);
    tela.avisoLimite.textContent = limite;
    tela.avisoLimite.hidden = !limite;
    const visiveis = Historico.filtrarHistorico(Historico.filtrarPorStatus(historico, filtro), tela.busca.value);
    tela.listaHistorico.innerHTML = renderizarHistorico(visiveis, {
      idAtual: dependencias.obterIdAtual(),
      existeAlgumSalvo: historico.length > 0,
      mostrarLucro: dependencias.mostrarLucro(),
      agendados: dependencias.obterAgendados(),
    });
  }

  tela.busca.addEventListener('input', desenhar);
  tela.filtrosStatus.addEventListener('click', (evento) => {
    const botao = /** @type {HTMLElement} */ (evento.target).closest('[data-filtro]');
    if (!(botao instanceof HTMLElement)) return;
    filtro = botao.dataset.filtro ?? 'todos';
    desenhar();
  });
  tela.listaHistorico.addEventListener('click', (evento) => {
    const { acao, id, status } = /** @type {HTMLElement} */ (evento.target).dataset;
    if (!id) return;
    if (acao === 'abrir') dependencias.aoAbrir(id);
    if (acao === 'apagar') dependencias.aoApagar(id);
    if (acao === 'agendar') dependencias.aoAgendar(id);
    if (acao === 'status' && status) dependencias.aoMudarStatus(id, status);
  });
  tela.listaHistorico.addEventListener('change', (evento) => {
    const campo = /** @type {HTMLSelectElement} */ (evento.target);
    if (campo.dataset.mudarStatus) dependencias.aoMudarStatus(campo.dataset.mudarStatus, campo.value);
  });

  return { desenhar };
}
