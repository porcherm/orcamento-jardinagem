/**
 * Animações de troca de tela: cartões em cascata e View Transitions.
 * O visual (durações e curvas) fica no css/estilos.css; aqui só se decide quando animar.
 * Com "reduzir movimento" ligado, nada disto roda.
 */

/** Do 8º bloco em diante todos entram juntos, para uma lista longa não demorar. */
const ULTIMO_ATRASO = 7;

/** Contêineres cujos filhos entram um a um (e não o contêiner inteiro). */
const LISTAS = 'ul, ol, [data-cascata]';

export const movimentoReduzido = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** @param {number} posicao @returns {number} valor de --i no CSS */
export const indiceDaCascata = (posicao) => Math.min(posicao, ULTIMO_ATRASO);

/** Só o que ocupa lugar na tela: um bloco escondido nunca avisaria que terminou de animar. */
const apareceNaTela = (bloco) => !bloco.classList.contains('so-leitor') && bloco.getClientRects().length > 0;

/** @param {Element} conteudo @returns {HTMLElement[]} */
function blocosDe(conteudo) {
  const blocos = [...conteudo.children].flatMap((filho) => (filho.matches(LISTAS) ? [...filho.children] : [filho]));
  return /** @type {HTMLElement[]} */ (blocos).filter(apareceNaTela);
}

let encerrarCascata = () => {};

/**
 * Faz os blocos da tela que acabou de aparecer entrarem um depois do outro.
 * Os blocos são marcados um a um: o que for redesenhado depois não anima de novo.
 * @param {Element|null} conteudo
 */
export function entrarEmCascata(conteudo) {
  encerrarCascata();
  if (!conteudo || movimentoReduzido()) return;
  const blocos = blocosDe(conteudo);
  const ultimo = blocos.at(-1);
  if (!ultimo) return;
  blocos.forEach((bloco, posicao) => {
    bloco.style.setProperty('--i', String(indiceDaCascata(posicao)));
    bloco.dataset.entra = '';
  });
  /** @param {Event} evento */
  const aoTerminar = (evento) => {
    if (evento.target === ultimo) encerrarCascata();
  };
  encerrarCascata = () => {
    conteudo.classList.remove('entrando');
    conteudo.removeEventListener('animationend', aoTerminar);
    blocos.forEach((bloco) => {
      bloco.style.removeProperty('--i');
      delete bloco.dataset.entra;
    });
  };
  conteudo.addEventListener('animationend', aoTerminar);
  conteudo.classList.add('entrando');
}

/**
 * Enquanto a transição roda, o toque cai no <html> e se perderia. Aqui ele encerra a
 * transição e é entregue ao que está embaixo do dedo.
 * @param {{skipTransition: () => void}} transicao
 * @returns {() => void} para de vigiar
 */
function naoPerderToques(transicao) {
  /** @param {MouseEvent} evento */
  const repassar = (evento) => {
    if (evento.target !== document.documentElement) return;
    // O dedo pode estar no ícone (SVG) de um botão: o clique vai para o controle em volta.
    const embaixo = document.elementFromPoint(evento.clientX, evento.clientY);
    const alvo = embaixo?.closest('button, a, input, select, textarea, label, summary');
    if (!(alvo instanceof HTMLElement)) return;
    alvo.focus({ preventScroll: true });
    alvo.click();
  };
  const aoTocar = () => {
    transicao.skipTransition();
    document.addEventListener('click', repassar, { capture: true, once: true });
  };
  document.addEventListener('pointerdown', aoTocar, { capture: true, once: true });
  return () => document.removeEventListener('pointerdown', aoTocar, { capture: true });
}

/** @type {unknown} */
let transicaoAtual = null;

/**
 * Muda a tela dentro de uma View Transition. Sem suporte (ou com movimento reduzido),
 * só muda, na hora.
 * @param {'revelar'|'aba'} tipo  Qual efeito o CSS usa (html[data-transicao]).
 * @param {() => void} mudarTela
 */
export function comTransicao(tipo, mudarTela) {
  if (!('startViewTransition' in document) || movimentoReduzido()) {
    mudarTela();
    return;
  }
  const raiz = document.documentElement;
  raiz.dataset.transicao = tipo;
  const transicao = document.startViewTransition(mudarTela);
  transicaoAtual = transicao;
  const pararDeVigiar = naoPerderToques(transicao);
  const limpar = () => {
    pararDeVigiar();
    if (transicaoAtual === transicao) delete raiz.dataset.transicao;
  };
  // Uma transição nova (ou a aba em segundo plano) cancela a anterior: não é erro.
  transicao.ready.catch(() => {});
  transicao.finished.then(limpar, limpar);
}
