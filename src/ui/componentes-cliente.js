/**
 * Página que o cliente vê ao abrir o link do orçamento. Função pura; tudo que veio do link é escapado.
 */
import { NOME_DO_NEGOCIO, calcularValidade } from '../domain/mensagem.js';
import { criarLinkDeResposta } from '../domain/link-do-cliente.js';
import { formatarMoeda, formatarNumero } from '../shared/formatacao.js';
import { escaparHtml } from './html.js';

const formatadorDeData = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' });

const cabecalho = `<header class="cliente-topo">
    <img src="icons/logo.svg" alt="" width="52" height="52" />
    <div><div class="marca">${NOME_DO_NEGOCIO}</div><h1 tabindex="-1">Orçamento</h1></div>
  </header>`;

/** @returns {string} página para link quebrado ou adulterado */
export function renderizarLinkInvalido() {
  return `${cabecalho}
  <main class="cliente-conteudo">
    <div class="cartao">
      <h2>Não deu para abrir este orçamento</h2>
      <p>O link chegou incompleto. Peça para o Cristiano mandar de novo pelo WhatsApp.</p>
    </div>
  </main>`;
}

/**
 * @param {import('../domain/link-do-cliente.js').OrcamentoDoCliente} orcamento
 * @returns {string}
 */
export function renderizarVisaoDoCliente(orcamento) {
  const para = orcamento.cliente ? `Para <b>${escaparHtml(orcamento.cliente)}</b>` : 'Seu orçamento';
  const local = orcamento.endereco ? ` · ${escaparHtml(orcamento.endereco)}` : '';
  const data = orcamento.data ? ` · ${escaparHtml(formatadorDeData.format(new Date(orcamento.data)))}` : '';
  const validade =
    orcamento.data && orcamento.total > 0
      ? `<p class="nota">Válido até ${escaparHtml(formatadorDeData.format(calcularValidade(orcamento.data)))}</p>`
      : '';
  const linhas = orcamento.itens
    .map(
      (item) =>
        `<tr><td>${escaparHtml(item.descricao)}</td><td>${item.aCombinar ? 'a combinar' : escaparHtml(formatarMoeda(item.valor))}</td></tr>`,
    )
    .join('');
  const pix = orcamento.pix
    ? `<div class="cartao pix">
        <span>Pagamento por Pix</span>
        <b id="chave-pix-cliente">${escaparHtml(orcamento.pix)}</b>
        <button type="button" class="btn contorno" id="copiar-pix-cliente">Copiar chave Pix</button>
      </div>`
    : '';
  return `${cabecalho}
  <main class="cliente-conteudo">
    <div class="cartao resumo">
      <p class="cliente-para">${para}${local}</p>
      <p class="nota">Código ${escaparHtml(orcamento.codigo || '—')}${data}</p>
      ${validade}
      <div class="resumo-area"><span>Área total</span><b>${escaparHtml(formatarNumero(orcamento.area))} m²</b></div>
      <table class="detalhes"><tbody>${linhas}</tbody></table>
      ${orcamento.minimo ? '<div class="minimo" style="display:block">Inclui o valor mínimo de serviço</div>' : ''}
      <div class="resumo-total"><span>Total</span><span class="total" id="total-cliente">${escaparHtml(formatarMoeda(orcamento.total))}</span></div>
    </div>
    <a class="btn whatsapp" id="aprovar" href="${escaparHtml(criarLinkDeResposta(orcamento, 'aprovar'))}" target="_blank" rel="noopener">Aprovar orçamento</a>
    <a class="btn contorno" id="duvida" href="${escaparHtml(criarLinkDeResposta(orcamento, 'duvida'))}" target="_blank" rel="noopener">Tenho uma dúvida</a>
    ${pix}
    <p class="nota">Ao aprovar, o WhatsApp abre com a mensagem pronta para o Cristiano. Confira os valores antes de enviar.</p>
    <div id="aviso-cliente" role="status"></div>
  </main>`;
}
