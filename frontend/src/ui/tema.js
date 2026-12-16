/**
 * Alterna entre tema padrão (Gramado Cortado) e tema claro.
 * Persiste a escolha no localStorage.
 */

/**
 * @param {HTMLElement} botao
 * @returns {void}
 */
export function criarAlternadorDeTema(botao) {
  const chave = 'orcamento-jardinagem:tema-claro';
  let temaClaro = localStorage.getItem(chave) === 'true';

  document.documentElement.dataset.temaClaro = temaClaro ? 'true' : 'false';
  botao.setAttribute('aria-pressed', String(temaClaro));

  botao.addEventListener('click', () => {
    temaClaro = !temaClaro;
    document.documentElement.dataset.temaClaro = temaClaro ? 'true' : 'false';
    botao.setAttribute('aria-pressed', String(temaClaro));
    localStorage.setItem(chave, String(temaClaro));
  });
}
