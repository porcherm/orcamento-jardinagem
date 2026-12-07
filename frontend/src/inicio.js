/**
 * Ponto de entrada da página.
 * - Link do orçamento (#ver=…): mostra só a página do cliente.
 * - Qualquer outro caso: carrega o app do Cristiano (main.js).
 */
import { ehLinkDoCliente } from './domain/link-do-cliente.js';

if (ehLinkDoCliente(window.location.hash)) {
  import('./ui/visao-do-cliente.js').then(({ mostrarVisaoDoCliente }) => mostrarVisaoDoCliente(window.location.hash));
} else {
  import('./main.js');
}
