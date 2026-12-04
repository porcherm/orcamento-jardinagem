/**
 * Aba Rendimentos: resumo do mês (com troca de mês), quem falta pagar e o que entrou no mês.
 */
import { listarAReceber, listarRecebidosNoMes, resumirMes, somarMeses } from '../domain/resumo.js';
import { renderizarListaDeRendimentos, renderizarResumo } from './componentes-rendimentos.js';

/**
 * @param {import('./tela.js').Tela} tela
 * @param {{obterHistorico: () => import('../domain/historico.js').RegistroDoHistorico[],
 *   aoMudarStatus: (id: string, status: string) => void}} dependencias
 */
export function criarAbaRendimentos(tela, { obterHistorico, aoMudarStatus }) {
  const hoje = new Date();
  let periodo = { ano: hoje.getFullYear(), mes: hoje.getMonth() };

  function desenhar() {
    const historico = obterHistorico();
    const aReceber = listarAReceber(historico);
    const recebidos = listarRecebidosNoMes(historico, periodo.ano, periodo.mes);
    tela.resumoMes.innerHTML = renderizarResumo(resumirMes(historico, periodo.ano, periodo.mes), periodo);
    tela.listaAReceber.innerHTML = renderizarListaDeRendimentos(aReceber, 'a-receber');
    tela.listaRecebidos.innerHTML = renderizarListaDeRendimentos(recebidos, 'recebidos');
    tela.contagemAReceber.textContent = aReceber.length ? `· ${aReceber.length}` : '';
    tela.contagemRecebidos.textContent = recebidos.length ? `· ${recebidos.length}` : '';
  }

  tela.resumoMes.addEventListener('click', (evento) => {
    const botao = /** @type {HTMLElement} */ (evento.target).closest('[data-mudar-mes]');
    if (!(botao instanceof HTMLElement)) return;
    periodo = somarMeses(periodo, Number(botao.dataset.mudarMes));
    desenhar();
  });
  [tela.listaAReceber, tela.listaRecebidos].forEach((lista) =>
    lista.addEventListener('click', (evento) => {
      const { acao, id, status } = /** @type {HTMLElement} */ (evento.target).dataset;
      if (acao === 'status' && id && status) aoMudarStatus(id, status);
    }),
  );

  return { desenhar };
}
