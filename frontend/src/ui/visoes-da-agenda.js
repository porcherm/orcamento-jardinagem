/**
 * As duas formas de ver a agenda: "Próximos" (lista por dia) e "Mês" (calendário com pontinhos, e o dia tocado
 * embaixo). Guarda só qual está aberta e qual dia está selecionado.
 */
import { atrasados, concluidos, diasComCompromisso, doDia, emAberto, proximos } from '../domain/agenda.js';
import { dataDeHoje, mesDaData, montarGradeDoMes, somarMeses } from '../domain/agenda-datas.js';
import { renderizarConcluidos, renderizarDia, renderizarMes, renderizarProximos } from './componentes-agenda.js';

/**
 * @param {import('./tela.js').Tela} tela
 * @param {{obterCompromissos: () => import('../domain/agenda.js').Compromisso[],
 *   conflitosDe: (compromisso: import('../domain/agenda.js').Compromisso) => string[]}} dependencias
 */
export function criarVisoesDaAgenda(tela, { obterCompromissos, conflitosDe }) {
  let visao = 'proximos';
  let selecionado = dataDeHoje();
  let { ano, mes } = mesDaData(selecionado);

  function desenharMes(lista, hoje) {
    const semanas = montarGradeDoMes(ano, mes);
    const comCompromisso = diasComCompromisso(lista);
    tela.mesAgenda.innerHTML = renderizarMes({ ano, mes, semanas, comCompromisso, hoje, selecionado });
    const itens = doDia(lista, selecionado);
    tela.listaAgenda.innerHTML = renderizarDia({ data: selecionado, hoje, itens, conflitosDe });
  }

  function desenhar() {
    const lista = obterCompromissos();
    const hoje = dataDeHoje();
    const aberto = emAberto(lista);
    tela.contagemAgenda.textContent = aberto.length ? `· ${aberto.length}` : '';
    tela.visaoAgenda.querySelectorAll('[data-visao]').forEach((botao) => {
      botao.setAttribute('aria-pressed', String(botao.getAttribute('data-visao') === visao));
    });
    tela.mesAgenda.hidden = visao !== 'mes';
    if (visao === 'mes') return desenharMes(lista, hoje);
    const dados = { atrasados: atrasados(lista, hoje), proximos: proximos(lista, hoje), hoje, conflitosDe };
    tela.listaAgenda.innerHTML = renderizarProximos(dados) + renderizarConcluidos(concluidos(lista), hoje);
  }

  tela.visaoAgenda.addEventListener('click', (evento) => {
    const nova = /** @type {HTMLElement} */ (evento.target).closest('[data-visao]')?.getAttribute('data-visao');
    if (!nova) return;
    visao = nova;
    desenhar();
  });
  tela.mesAgenda.addEventListener('click', (evento) => {
    const alvo = /** @type {HTMLElement} */ (evento.target);
    const diferenca = alvo.closest('[data-mes]')?.getAttribute('data-mes');
    const dia = alvo.closest('[data-dia]')?.getAttribute('data-dia');
    if (diferenca) ({ ano, mes } = somarMeses({ ano, mes }, Number(diferenca)));
    if (dia) selecionado = dia;
    if (diferenca || dia) desenhar();
  });

  return {
    desenhar,
    /** Volta para a lista de próximos (ex.: ao abrir o formulário a partir de um orçamento). */
    mostrarProximos() {
      visao = 'proximos';
      desenhar();
    },
  };
}
