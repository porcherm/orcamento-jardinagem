import { formatarMoeda, formatarNumero } from '../shared/formatacao.js';

export const NOME_DO_NEGOCIO = 'Cristiano Jardinagens';

/** Por quantos dias o preço vale, contados da data do orçamento. */
export const DIAS_DE_VALIDADE = 7;

/**
 * @param {number} data  timestamp do orçamento
 * @returns {Date} último dia em que o preço vale
 */
export function calcularValidade(data) {
  const validade = new Date(data);
  validade.setDate(validade.getDate() + DIAS_DE_VALIDADE);
  return validade;
}

const formatadorDeDia = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });

/**
 * @typedef {Object} DadosDaMensagem
 * @property {string} cliente
 * @property {string} endereco
 * @property {import('./orcamento.js').ResultadoDoOrcamento} resultado
 * @property {{telefone: string, pix: string}} contato
 * @property {number} [data]          timestamp do orçamento, de onde conta a validade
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
export function montarMensagem({ cliente, endereco, resultado, contato, data = 0, codigo = '', linkDoCliente = '' }) {
  const materiais = resultado.itens.filter((item) => item.tipo === 'material');
  const temPreco = resultado.total > 0;

  return [
    saudacao(cliente.trim()),
    secaoDoLocal(endereco.trim(), resultado),
    secaoDeServicos(resultado),
    secaoDeMateriais(materiais),
    secaoDoTotal(resultado),
    temPreco && data > 0 && `Válido até ${formatadorDeDia.format(calcularValidade(data))}.`,
    secaoDePagamento(contato),
    linkDoCliente && `👉 Toque para ver e aprovar:\n${linkDoCliente}`,
    despedida(temPreco),
    codigo && `Orçamento nº ${codigo}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

/** @param {string} nome */
const saudacao = (nome) => `${nome ? `Olá, ${nome}!` : 'Olá!'} 🌿\nSegue seu orçamento da *${NOME_DO_NEGOCIO}*.`;

/**
 * Local e, quando nenhum serviço mostra a área, a área do terreno.
 * @param {string} endereco
 * @param {import('./orcamento.js').ResultadoDoOrcamento} resultado
 */
function secaoDoLocal(endereco, { areaTotal, itens }) {
  // Só os serviços por m² têm fator; sem nenhum deles, a área vai numa linha própria.
  const areaNosServicos = itens.some((item) => item.tipo === 'servico' && item.fator !== undefined);
  return linhasPreenchidas([
    endereco && `Local: ${endereco}`,
    !areaNosServicos && areaTotal > 0 && `Área: ${formatarNumero(areaTotal)} m²`,
  ]);
}

/**
 * Serviços e extras (deslocamento, descarte), cada um com o seu valor.
 * @param {import('./orcamento.js').ResultadoDoOrcamento} resultado
 */
function secaoDeServicos({ areaTotal, itens }) {
  const servicos = itens.filter((item) => item.tipo === 'servico');
  const extras = itens.filter((item) => !['servico', 'material'].includes(item.tipo));
  const area = `${formatarNumero(areaTotal)} m²`;
  if (!servicos.length && !extras.length) return itens.length ? '' : 'Serviço: —';

  return linhasPreenchidas([
    '*Serviços:*',
    ...servicos.map(
      (item) => `*${item.descricao}*${item.fator === undefined ? '' : ` (${area})`}: ${formatarMoeda(item.valor)}`,
    ),
    ...extras.map(descreverItemComValor),
  ]);
}

/** @param {import('./orcamento.js').ResultadoDoOrcamento} resultado */
const secaoDoTotal = ({ total, valorMinimoAplicado }) =>
  linhasPreenchidas([
    // Sem esta linha a soma dos itens não bateria com o total.
    valorMinimoAplicado && 'Inclui o valor mínimo de serviço',
    `*Total: ${formatarMoeda(total)}*`,
  ]);

/** @param {{telefone: string, pix: string}} contato */
const secaoDePagamento = ({ pix, telefone }) =>
  linhasPreenchidas([pix.trim() && `Pix: ${pix.trim()}`, telefone.trim() && `Contato: ${telefone.trim()}`]);

/** @param {boolean} temPreco  sem preço não há o que aprovar */
const despedida = (temPreco) =>
  linhasPreenchidas([
    temPreco && 'Se preferir, é só responder *APROVADO* aqui.',
    'Qualquer dúvida, estou à disposição!',
  ]);

/** @param {import('./orcamento.js').ItemDoOrcamento[]} materiais @returns {string} vazio se não houver */
const secaoDeMateriais = (materiais) =>
  materiais.length ? linhasPreenchidas(['*Produtos:*', ...materiais.map(descreverItemComValor)]) : '';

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
