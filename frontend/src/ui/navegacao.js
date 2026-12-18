/**
 * Liga a navegação (abas e passos) à tela: mostra/esconde as seções,
 * marca o passo e a aba atuais e cuida dos botões de voltar e próximo.
 * As regras (qual é o próximo passo, o que aparece em cada aba) ficam em app/navegacao.js.
 */
import * as Navegacao from '../app/navegacao.js';
import { elementosEm as todos } from './tela.js';
import { comTransicao, entrarEmCascata } from './transicoes.js';

/**
 * @param {HTMLElement} elemento
 * @param {boolean} atual
 * @param {string} tipo  'step' para passos, 'page' para abas.
 */
function marcarAtual(elemento, atual, tipo) {
  if (atual) elemento.setAttribute('aria-current', tipo);
  else elemento.removeAttribute('aria-current');
}

/**
 * @param {import('./tela.js').Tela} tela
 * @param {Navegacao.Navegacao} estado
 */
function desenharNavegacao(tela, estado) {
  const descricao = Navegacao.descreverNavegacao(estado);
  tela.tituloTela.textContent = descricao.titulo;
  tela.contagemPasso.textContent = descricao.contagem;
  tela.passos.hidden = !descricao.mostrarPassos;
  tela.voltarPasso.hidden = !descricao.mostrarVoltar;
  tela.barraTotal.hidden = !descricao.mostrarBarraDoTotal;
  tela.proximoPasso.textContent = `${descricao.textoDoProximo} →`;

  todos(document, '[data-aba-conteudo]').forEach((secao) => {
    secao.hidden = secao.dataset.abaConteudo !== estado.aba;
  });
  todos(document, '[data-passo]').forEach((secao) => {
    secao.hidden = Number(secao.dataset.passo) !== estado.passo;
  });
  todos(tela.passos, '[data-ir-passo]').forEach((botao) => {
    const passo = Number(botao.dataset.irPasso);
    botao.classList.toggle('feito', passo < estado.passo);
    marcarAtual(botao, passo === estado.passo, 'step');
  });
  todos(tela.abas, '[data-aba]').forEach((botao) => {
    marcarAtual(botao, botao.dataset.aba === estado.aba, 'page');
  });
}

/**
 * No computador as abas ficam num menu flutuante, aberto pelo botão de três linhas do topo.
 * Fecha ao escolher uma aba, ao clicar fora ou com Esc. No celular o botão nem aparece
 * (as abas ficam na barra de baixo), então nada disto entra em jogo.
 * @param {import('./tela.js').Tela} tela
 */
function ligarMenuFlutuante(tela) {
  const botao = tela.abrirMenu;
  const estaAberto = () => botao.getAttribute('aria-expanded') === 'true';

  /** @param {boolean} aberto */
  function mostrar(aberto) {
    botao.setAttribute('aria-expanded', String(aberto));
    document.body.classList.toggle('menu-aberto', aberto);
  }

  botao.addEventListener('click', () => {
    const abrir = !estaAberto();
    mostrar(abrir);
    if (abrir) tela.abas.querySelector('button')?.focus({ preventScroll: true });
  });
  tela.abas.addEventListener('click', (evento) => {
    if (/** @type {HTMLElement} */ (evento.target).closest('[data-aba]')) mostrar(false);
  });
  document.addEventListener('click', (evento) => {
    const alvo = /** @type {Node} */ (evento.target);
    if (estaAberto() && !botao.contains(alvo) && !tela.abas.contains(alvo)) mostrar(false);
  });
  document.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape' || !estaAberto()) return;
    mostrar(false);
    botao.focus();
  });
}

/** @param {Navegacao.Navegacao} estado */
function conteudoVisivel(estado) {
  return document.querySelector(
    estado.aba === Navegacao.ABAS.ORCAMENTO ? `[data-passo="${estado.passo}"]` : `[data-aba-conteudo="${estado.aba}"]`,
  );
}

/**
 * @param {import('./tela.js').Tela} tela
 * @param {{inicial: Navegacao.Navegacao, aoMudar: (navegacao: Navegacao.Navegacao) => void,
 *   aoTrocarDeAba: (anterior: string, nova: string) => void}} opcoes
 */
export function criarNavegacaoDaTela(tela, { inicial, aoMudar, aoTrocarDeAba }) {
  let estado = inicial;

  const desenhar = () => desenharNavegacao(tela, estado);

  /** Leva o foco ao título da tela que acabou de aparecer (o leitor de tela anuncia o passo novo). */
  function focarTituloDaTela() {
    const seletor =
      estado.aba === Navegacao.ABAS.ORCAMENTO
        ? `[data-passo="${estado.passo}"] h2`
        : `[data-aba-conteudo="${estado.aba}"] h2`;
    /** @type {HTMLElement|null} */ (document.querySelector(seletor))?.focus({ preventScroll: true });
  }

  /** Desenha a tela em que o estado está agora (que pode já ser outra, se tocaram de novo). */
  function mostrarTelaNova() {
    desenhar();
    window.scrollTo({ top: 0 });
    focarTituloDaTela();
    entrarEmCascata(conteudoVisivel(estado));
  }

  /**
   * @param {Navegacao.Navegacao} novoEstado
   * @param {{peloVoltarDoAparelho?: boolean}} [opcoes]
   */
  function ir(novoEstado, { peloVoltarDoAparelho = false } = {}) {
    const anterior = estado;
    const trocouDeAba = novoEstado.aba !== anterior.aba;
    estado = novoEstado;
    if (!trocouDeAba && novoEstado.passo === anterior.passo) {
      desenhar();
    } else {
      // Cada tela vira uma entrada do histórico: o "voltar" do Android/navegador volta uma tela
      // em vez de fechar o app no meio do orçamento.
      if (!peloVoltarDoAparelho) history.pushState({ ...history.state, navegacao: estado }, '');
      if (trocouDeAba) {
        aoTrocarDeAba(anterior.aba, estado.aba);
        comTransicao('aba', mostrarTelaNova);
      } else {
        mostrarTelaNova();
      }
    }
    aoMudar(estado);
  }

  window.addEventListener('popstate', (evento) => {
    const salvo = evento.state?.navegacao;
    if (salvo) ir(Navegacao.normalizarNavegacao(salvo), { peloVoltarDoAparelho: true });
  });
  history.replaceState({ ...history.state, navegacao: estado }, '');

  document.addEventListener('click', (evento) => {
    const alvo = /** @type {HTMLElement} */ (evento.target);
    const botaoDePasso = /** @type {HTMLElement|null} */ (alvo.closest('[data-ir-passo]'));
    if (botaoDePasso) ir(Navegacao.irParaPasso(estado, Number(botaoDePasso.dataset.irPasso)));
    const botaoDeAba = /** @type {HTMLElement|null} */ (alvo.closest('[data-aba]'));
    if (botaoDeAba) ir(Navegacao.trocarAba(estado, botaoDeAba.dataset.aba ?? ''));
  });
  ligarMenuFlutuante(tela);
  tela.voltarPasso.addEventListener('click', () => ir(Navegacao.voltar(estado)));
  tela.proximoPasso.addEventListener('click', () => ir(Navegacao.avancar(estado)));

  desenhar();

  return {
    /** @param {number} passo */
    irParaPasso: (passo) => ir(Navegacao.irParaPasso(estado, passo)),
    /** @param {string} aba */
    irParaAba: (aba) => ir(Navegacao.trocarAba(estado, aba)),
  };
}
