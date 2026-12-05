/**
 * Aba Rendimentos: resumo do mês (com troca de mês), quem falta pagar e o que entrou no mês.
 */
import { listarAReceber, listarRecebidosNoMes, resumirMes, somarMeses } from '../domain/resumo.js';
import { formatarSoma, renderizarListaDeRendimentos, renderizarResumo } from './componentes-rendimentos.js';
import { animarNumero, valorNaTela } from './animar-numero.js';
import { elementosEm } from './tela.js';

/**
 * @param {import('./tela.js').Tela} tela
 * @param {{obterHistorico: () => import('../domain/historico.js').RegistroDoHistorico[],
 *   aoMudarStatus: (id: string, status: string) => void}} dependencias
 */
export function criarAbaRendimentos(tela, { obterHistorico, aoMudarStatus }) {
  const hoje = new Date();
  let periodo = { ano: hoje.getFullYear(), mes: hoje.getMonth() };

  /** @type {ReturnType<typeof resumirMes>|undefined} */
  let resumo;
  /** Último valor de cada número que a pessoa viu: é dali que a contagem começa. */
  let vistos = {};

  const numeros = () => elementosEm(tela.resumoMes, '[data-numero]');
  const estaAVista = () => !tela.resumoMes.closest('[hidden]');
  const valoresDoResumo = () =>
    Object.fromEntries(numeros().map(({ dataset }) => [dataset.numero, resumo?.[dataset.numero ?? ''].valor]));

  /** Conta de `de` até o valor atual de cada um dos 4 números. */
  function contar(de) {
    const finais = valoresDoResumo();
    numeros().forEach((elemento) => {
      const chave = elemento.dataset.numero ?? '';
      animarNumero(elemento, finais[chave], formatarSoma, { de: de[chave] ?? 0 });
    });
    vistos = finais;
  }

  /** O que está nos cartões agora, inclusive no meio de uma contagem. */
  const lerCartoes = () =>
    Object.fromEntries(numeros().map((elemento) => [elemento.dataset.numero, valorNaTela(elemento)]));

  function desenhar() {
    const primeiraVez = !resumo;
    const antes = { ...vistos, ...(estaAVista() ? lerCartoes() : {}) };
    const historico = obterHistorico();
    const aReceber = listarAReceber(historico);
    const recebidos = listarRecebidosNoMes(historico, periodo.ano, periodo.mes);
    resumo = resumirMes(historico, periodo.ano, periodo.mes);
    tela.resumoMes.innerHTML = renderizarResumo(resumo, periodo);
    tela.listaAReceber.innerHTML = renderizarListaDeRendimentos(aReceber, 'a-receber');
    tela.listaRecebidos.innerHTML = renderizarListaDeRendimentos(recebidos, 'recebidos');
    tela.contagemAReceber.textContent = aReceber.length ? `· ${aReceber.length}` : '';
    tela.contagemRecebidos.textContent = recebidos.length ? `· ${recebidos.length}` : '';
    // Ao abrir o app não conta; com a aba escondida, guarda para contar quando ela aparecer.
    if (primeiraVez) vistos = valoresDoResumo();
    else if (estaAVista()) contar(antes);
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

  return { desenhar, aoMostrar: () => contar(vistos) };
}
