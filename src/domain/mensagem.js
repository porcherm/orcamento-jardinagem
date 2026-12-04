import { formatarMoeda, formatarNumero } from '../shared/formatacao.js';

export const NOME_DO_NEGOCIO = 'Cristiano Jardinagens';

/**
 * @typedef {Object} DadosDaMensagem
 * @property {string} cliente
 * @property {string} endereco
 * @property {import('./orcamento.js').ResultadoDoOrcamento} resultado
 * @property {{telefone: string, pix: string}} contato
 * @property {string} [codigo]        código curto do orçamento
 * @property {string} [linkDoCliente] link para o cliente ver e aprovar
 */

/**
 * Monta o texto do orçamento que vai pro cliente pelo WhatsApp.
 * Usa *asteriscos* porque o WhatsApp mostra isso em negrito.
 *
 * @param {DadosDaMensagem} dados
 * @returns {string}
 */
export function montarMensagem({ cliente, endereco, resultado, contato, codigo = '', linkDoCliente = '' }) {
  const servicos = resultado.itens.filter((item) => item.tipo === 'servico');
  const materiais = resultado.itens.filter((item) => item.tipo === 'material');
  const extras = resultado.itens.filter((item) => !['servico', 'material'].includes(item.tipo));

  const cabecalho = [
    `*Orçamento – ${NOME_DO_NEGOCIO}*${codigo ? ` (${codigo})` : ''}`,
    cliente.trim() && `Cliente: ${cliente.trim()}`,
    endereco.trim() && `Local: ${endereco.trim()}`,
    `Área: ${formatarNumero(resultado.areaTotal)} m²`,
    `Serviço: ${servicos.map((item) => item.descricao).join(', ') || '—'}`,
    ...extras.map((item) => `${item.descricao}: ${formatarMoeda(item.valor)}`),
  ];
  const pagamento = [
    contato.pix.trim() && `Pix: ${contato.pix.trim()}`,
    contato.telefone.trim() && `Contato: ${contato.telefone.trim()}`,
  ];

  return [
    linhasPreenchidas(cabecalho),
    secaoDeMateriais(materiais),
    `*Total: ${formatarMoeda(resultado.total)}*`,
    linhasPreenchidas(pagamento),
    linkDoCliente && `Ver e aprovar o orçamento:\n${linkDoCliente}`,
    'Qualquer dúvida, é só chamar!',
  ]
    .filter(Boolean)
    .join('\n\n');
}

/** @param {import('./orcamento.js').ItemDoOrcamento[]} materiais @returns {string} vazio se não houver */
const secaoDeMateriais = (materiais) =>
  materiais.length ? linhasPreenchidas(['*Plantas e materiais:*', ...materiais.map(descreverItemComValor)]) : '';

/** @param {import('./orcamento.js').ItemDoOrcamento} item */
const descreverItemComValor = (item) =>
  `${item.descricao}: ${item.aCombinar ? 'a combinar' : formatarMoeda(item.valor)}`;

/** @param {Array<string|false>} linhas */
const linhasPreenchidas = (linhas) => linhas.filter(Boolean).join('\n');

/**
 * Link que abre o WhatsApp com a mensagem já escrita (o usuário escolhe o contato).
 *
 * @param {string} mensagem
 * @returns {string}
 */
export function criarLinkDoWhatsApp(mensagem) {
  return `https://wa.me/?text=${encodeURIComponent(mensagem)}`;
}
