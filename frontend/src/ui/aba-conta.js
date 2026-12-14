/**
 * Aba Conta: dados do Cristiano que vão nos orçamentos (telefone e Pix) e o botão Sair.
 */
import { desconectar, sair } from './login.js';

/**
 * @param {import('./tela.js').Tela} tela
 * @param {{obterContato: () => {telefone: string, pix: string}, aoMudarContato: () => void}} dependencias
 */
export function criarAbaConta(tela, { obterContato, aoMudarContato }) {
  function desenhar() {
    const contato = obterContato();
    tela.telefone.value = contato.telefone;
    tela.pix.value = contato.pix;
  }

  for (const chave of /** @type {const} */ (['telefone', 'pix'])) {
    tela[chave].addEventListener('input', () => {
      obterContato()[chave] = tela[chave].value.trim();
      aoMudarContato();
    });
  }
  tela.sair.addEventListener('click', sair);
  tela.desconectar.addEventListener('click', desconectar);

  return { desenhar };
}
