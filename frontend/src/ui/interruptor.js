/**
 * Interruptor (switch) com ícone dentro da bolinha. O botão em si é um
 * <button role="switch">; este código só liga o clique ao estado e esconde
 * ou mostra o painel que ele controla.
 *
 * @param {HTMLElement} botao
 * @param {HTMLElement} painel  aparece só quando o interruptor está ligado
 * @param {(ligado: boolean) => void} aoMudar  chamado só quando a pessoa clica
 */
export function ligarInterruptor(botao, painel, aoMudar) {
  /** @param {boolean} ligado */
  const definir = (ligado) => {
    botao.setAttribute('aria-checked', String(ligado));
    painel.hidden = !ligado;
  };
  botao.addEventListener('click', () => {
    const ligado = botao.getAttribute('aria-checked') !== 'true';
    definir(ligado);
    aoMudar(ligado);
  });
  return { definir };
}
