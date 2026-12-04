/**
 * Quando o app é aberto pelo link do orçamento (#ver=…), mostra só a página do cliente:
 * sem login, sem as abas e sem tocar nos dados salvos no aparelho de quem abriu.
 */
import { lerLinkDoCliente } from '../domain/link-do-cliente.js';
import { NOME_DO_NEGOCIO } from '../domain/mensagem.js';
import { renderizarLinkInvalido, renderizarVisaoDoCliente } from './componentes-cliente.js';
import { copiarTexto } from './area-de-transferencia.js';

const PARTES_DO_APP = ['#tela-login', '.topo', '#passos', '.conteudo', '.rodape'];

/** @param {string} hash location.hash, começando com "#ver=" */
export function mostrarVisaoDoCliente(hash) {
  const orcamento = lerLinkDoCliente(hash);
  PARTES_DO_APP.forEach((seletor) => {
    const parte = /** @type {HTMLElement|null} */ (document.querySelector(seletor));
    if (parte) parte.hidden = true;
  });
  const tela = /** @type {HTMLElement} */ (document.getElementById('tela-cliente'));
  tela.innerHTML = orcamento ? renderizarVisaoDoCliente(orcamento) : renderizarLinkInvalido();
  tela.hidden = false;
  document.body.classList.add('modo-cliente');
  document.title = `Orçamento – ${NOME_DO_NEGOCIO}`;
  document.documentElement.dataset.pronto = 'cliente';

  document.getElementById('copiar-pix-cliente')?.addEventListener('click', async () => {
    const aviso = /** @type {HTMLElement} */ (document.getElementById('aviso-cliente'));
    const copiou = await copiarTexto(orcamento?.pix ?? '');
    aviso.textContent = copiou ? 'Chave Pix copiada!' : `Copie a chave: ${orcamento?.pix ?? ''}`;
  });
}
