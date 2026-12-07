/**
 * Números que sobem contando. Enquanto contam, o leitor de tela recebe só o valor final
 * (num span .so-leitor) e a contagem fica num span aria-hidden. No fim, o elemento volta a
 * ter só o texto formatado.
 */
import { movimentoReduzido } from './transicoes.js';

/**
 * easeOutCubic: começa rápido e freia no fim.
 * @param {number} t  de 0 a 1 (fora disso é limitado)
 */
export const suavizarSaida = (t) => 1 - (1 - Math.min(Math.max(t, 0), 1)) ** 3;

/** Número que está aparecendo agora em cada elemento. */
const naTela = new WeakMap();
/** Qual contagem manda em cada elemento: uma nova (ou um valor direto) cancela a anterior. */
const contagens = new WeakMap();

/** @param {Element} elemento @returns {number|undefined} */
export const valorNaTela = (elemento) => naTela.get(elemento);

/**
 * Troca o valor direto, sem contar (e cancela a contagem em andamento).
 * @param {Element} elemento
 * @param {number} valor
 * @param {(valor: number) => string} formatar
 */
export function mostrarNumero(elemento, valor, formatar) {
  contagens.delete(elemento);
  naTela.set(elemento, valor);
  elemento.textContent = formatar(valor);
}

/** Monta os dois spans e devolve o que mostra a contagem. */
function prepararContagem(elemento, textoFinal) {
  const paraLeitor = elemento.ownerDocument.createElement('span');
  paraLeitor.className = 'so-leitor';
  paraLeitor.textContent = textoFinal;
  const visivel = elemento.ownerDocument.createElement('span');
  visivel.setAttribute('aria-hidden', 'true');
  elemento.replaceChildren(paraLeitor, visivel);
  return visivel;
}

/**
 * @typedef {Object} OpcoesDaContagem
 * @property {number} [duracao]  em milissegundos
 * @property {number} [de]       valor inicial; sem ele, o que está na tela (ou 0)
 * @property {() => number} [agora]
 * @property {(quadro: () => void) => unknown} [pedirQuadro]
 * @property {boolean} [reduzirMovimento]
 */

/** @param {Element} elemento @param {OpcoesDaContagem} opcoes */
const completar = (elemento, opcoes) => ({
  duracao: 600,
  agora: () => globalThis.performance.now(),
  pedirQuadro: (quadro) => globalThis.requestAnimationFrame(quadro),
  reduzirMovimento: movimentoReduzido(),
  ...opcoes,
  de: opcoes.de ?? naTela.get(elemento) ?? 0,
});

/**
 * @param {Element} elemento
 * @param {number} valorFinal
 * @param {(valor: number) => string} formatar
 * @param {OpcoesDaContagem} [opcoes]
 */
export function animarNumero(elemento, valorFinal, formatar, opcoes = {}) {
  const { duracao, de, agora, pedirQuadro, reduzirMovimento } = completar(elemento, opcoes);
  if (reduzirMovimento || de === valorFinal || duracao <= 0) {
    mostrarNumero(elemento, valorFinal, formatar);
    return;
  }
  const contagem = Symbol('contagem');
  contagens.set(elemento, contagem);
  const visivel = prepararContagem(elemento, formatar(valorFinal));
  const inicio = agora();

  const desenhar = (progresso) => {
    const valor = de + (valorFinal - de) * suavizarSaida(progresso);
    naTela.set(elemento, valor);
    visivel.textContent = formatar(valor);
  };
  const quadro = () => {
    if (contagens.get(elemento) !== contagem) return;
    const progresso = (agora() - inicio) / duracao;
    // Elemento redesenhado (saiu da página): encerra já, com o texto certo.
    if (progresso >= 1 || elemento.isConnected === false) {
      mostrarNumero(elemento, valorFinal, formatar);
      return;
    }
    desenhar(progresso);
    pedirQuadro(quadro);
  };
  desenhar(0);
  pedirQuadro(quadro);
}
