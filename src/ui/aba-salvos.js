/**
 * Aba Salvos: resumo do mês, filtros por situação, busca e a lista com as ações de cada orçamento.
 * As regras ficam em domain/ (status, resumo, histórico); aqui só se liga a tela a elas.
 */
import * as Historico from '../domain/historico.js';
import { NOMES_DOS_STATUS } from '../domain/status.js';
import { resumirMes, somarMeses } from '../domain/resumo.js';
import { renderizarFiltros, renderizarHistorico, renderizarResumo } from './componentes-salvos.js';

/**
 * @typedef {import('../domain/historico.js').RegistroDoHistorico} Registro
 * @typedef {Object} DependenciasDaAba
 * @property {() => Registro[]} obterHistorico
 * @property {(historico: Registro[]) => void} gravarHistorico
 * @property {() => string|null} obterIdAtual
 * @property {(id: string) => void} aoAbrir
 * @property {(id: string) => void} aoApagar
 * @property {{mostrar: (texto: string, opcoes?: {aoDesfazer?: () => void}) => void}} aviso
 */

/**
 * @param {import('./tela.js').Tela} tela
 * @param {DependenciasDaAba} dependencias
 */
export function criarAbaSalvos(tela, dependencias) {
  const hoje = new Date();
  let periodo = { ano: hoje.getFullYear(), mes: hoje.getMonth() };
  let filtro = 'todos';

  function desenhar() {
    const historico = dependencias.obterHistorico();
    tela.resumoMes.innerHTML = renderizarResumo(resumirMes(historico, periodo.ano, periodo.mes), periodo);
    tela.filtrosStatus.innerHTML = renderizarFiltros(Historico.contarPorStatus(historico), filtro);
    tela.contagemHistorico.textContent = historico.length ? `· ${historico.length}` : '';
    const visiveis = Historico.filtrarHistorico(Historico.filtrarPorStatus(historico, filtro), tela.busca.value);
    tela.listaHistorico.innerHTML = renderizarHistorico(visiveis, {
      idAtual: dependencias.obterIdAtual(),
      existeAlgumSalvo: historico.length > 0,
    });
  }

  /** @param {string} id @param {string} status */
  function mudarStatus(id, status) {
    const anterior = dependencias.obterHistorico();
    dependencias.gravarHistorico(Historico.alterarStatusNoHistorico(anterior, id, status));
    dependencias.aviso.mostrar(`Marcado como "${NOMES_DOS_STATUS[status]}".`, {
      aoDesfazer: () => dependencias.gravarHistorico(anterior),
    });
  }

  tela.busca.addEventListener('input', desenhar);
  tela.resumoMes.addEventListener('click', (evento) => {
    const botao = /** @type {HTMLElement} */ (evento.target).closest('[data-mudar-mes]');
    if (!(botao instanceof HTMLElement)) return;
    periodo = somarMeses(periodo, Number(botao.dataset.mudarMes));
    desenhar();
  });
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
    if (acao === 'status' && status) mudarStatus(id, status);
  });
  tela.listaHistorico.addEventListener('change', (evento) => {
    const campo = /** @type {HTMLSelectElement} */ (evento.target);
    if (campo.dataset.mudarStatus) mudarStatus(campo.dataset.mudarStatus, campo.value);
  });

  return { desenhar };
}
