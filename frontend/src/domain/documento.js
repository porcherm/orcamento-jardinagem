/**
 * O que vai escrito no PDF do orçamento. Aqui só o conteúdo; o desenho da página fica em ui/pdf.js.
 * Para mudar os textos do documento, é neste arquivo.
 */
import { NOME_DO_NEGOCIO } from './mensagem.js';
import { formatarMoeda, formatarNumero } from '../shared/formatacao.js';

const formatadorDeData = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' });

/**
 * As fontes padrão do PDF só têm o alfabeto latino: emojis e afins sairiam embaralhados.
 * @param {string} texto
 */
export const limparParaPdf = (texto) =>
  texto
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[^\x20-\xFF]/g, '')
    .trim();

/**
 * @typedef {Object} DocumentoDoOrcamento
 * @property {string} negocio
 * @property {string} titulo
 * @property {string} codigo
 * @property {string} data
 * @property {{rotulo: string, valor: string}[]} dados      cliente, local e área
 * @property {{descricao: string, valor: string}[]} itens
 * @property {string} observacao   vazio quando não há
 * @property {string} total
 * @property {string[]} pagamento  linhas de Pix e contato
 * @property {string} link         página para o cliente aprovar ('' quando não há)
 * @property {string} nomeDoArquivo
 */

/**
 * @param {Object} entrada
 * @param {{cliente: string, endereco: string}} entrada.pedido
 * @param {import('./orcamento.js').ResultadoDoOrcamento} entrada.resultado
 * @param {{telefone: string, pix: string}} entrada.contato
 * @param {string} entrada.codigo
 * @param {number} entrada.data
 * @param {string} entrada.link
 * @returns {DocumentoDoOrcamento}
 */
export function montarDocumento({ pedido, resultado, contato, codigo, data, link }) {
  const dados = [
    { rotulo: 'Cliente', valor: limparParaPdf(pedido.cliente) },
    { rotulo: 'Local', valor: limparParaPdf(pedido.endereco) },
    { rotulo: 'Área', valor: resultado.areaTotal > 0 ? `${formatarNumero(resultado.areaTotal)} m²` : '' },
  ];
  const pagamento = [
    contato.pix && `Pix: ${limparParaPdf(contato.pix)}`,
    contato.telefone && `Contato: ${limparParaPdf(contato.telefone)}`,
  ];
  return {
    negocio: NOME_DO_NEGOCIO,
    titulo: 'Orçamento',
    codigo,
    data: formatadorDeData.format(new Date(data)),
    dados: dados.filter((linha) => linha.valor),
    itens: resultado.itens.map((item) => ({
      descricao: limparParaPdf(item.descricao),
      valor: item.aCombinar ? 'a combinar' : formatarMoeda(item.valor),
    })),
    observacao: resultado.valorMinimoAplicado ? 'Inclui o valor mínimo de serviço.' : '',
    total: formatarMoeda(resultado.total),
    pagamento: pagamento.filter(Boolean),
    link,
    nomeDoArquivo: `orcamento-${codigo}.pdf`,
  };
}
