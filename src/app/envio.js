/**
 * Junta o que vai pro cliente: o conteúdo do PDF e o texto para copiar, com o código e o link para aprovar.
 */
import { montarMensagem } from '../domain/mensagem.js';
import { montarDocumento } from '../domain/documento.js';
import { codigoDoOrcamento } from '../domain/historico.js';
import { criarLinkDoCliente, criarOrcamentoDoCliente } from '../domain/link-do-cliente.js';

/**
 * @param {Object} dados
 * @param {import('./pedido.js').PedidoNaTela & {id: string}} dados.pedido
 * @param {import('../domain/orcamento.js').ResultadoDoOrcamento} dados.resultado
 * @param {{telefone: string, pix: string}} dados.contato
 * @param {string} dados.base      endereço do app (sem o #)
 * @param {number} dados.criadoEm  data que aparece para o cliente
 */
export function prepararEnvio({ pedido, resultado, contato, base, criadoEm }) {
  const codigo = codigoDoOrcamento(pedido.id);
  const orcamento = criarOrcamentoDoCliente({
    codigo,
    cliente: pedido.cliente,
    endereco: pedido.endereco,
    resultado,
    contato,
    data: criadoEm,
  });
  // Sem nada a cobrar não faz sentido mandar o link de aprovação.
  const linkDoCliente = resultado.total > 0 ? criarLinkDoCliente(base, orcamento) : '';
  const mensagem = montarMensagem({ ...pedido, resultado, contato, codigo, linkDoCliente });
  const documento = montarDocumento({ pedido, resultado, contato, codigo, data: criadoEm, link: linkDoCliente });
  return { codigo, linkDoCliente, mensagem, documento };
}
