const DURACAO_PADRAO_MS = 3500;
const DURACAO_COM_DESFAZER_MS = 7000;

/**
 * Mensagem curta abaixo dos botões ("Orçamento salvo ✓"),
 * com botão "Desfazer" opcional.
 *
 * @param {HTMLElement} elemento
 */
export function criarAviso(elemento) {
  let temporizador;

  /**
   * @param {string} texto
   * @param {{aoDesfazer?: () => void}} [opcoes]
   */
  function mostrar(texto, { aoDesfazer } = {}) {
    elemento.textContent = texto;
    if (aoDesfazer) {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.textContent = 'Desfazer';
      botao.addEventListener('click', () => {
        aoDesfazer();
        limpar();
      });
      elemento.append(botao);
    }
    clearTimeout(temporizador);
    temporizador = setTimeout(limpar, aoDesfazer ? DURACAO_COM_DESFAZER_MS : DURACAO_PADRAO_MS);
  }

  function limpar() {
    elemento.textContent = '';
  }

  return { mostrar };
}
