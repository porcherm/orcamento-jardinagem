/**
 * Estado do orçamento que está sendo preenchido na tela.
 * Todas as funções de alteração são imutáveis: devolvem um pedido novo.
 * Isso deixa o "Desfazer" trivial e facilita os testes.
 */
import { FORMAS, FORMA_PADRAO } from '../domain/formas.js';
import { DIFICULDADES, DIFICULDADE_PADRAO } from '../domain/precos.js';

/**
 * @typedef {import('../domain/orcamento.js').Pedido & {
 *   id: string|null,
 *   cliente: string,
 *   endereco: string,
 *   parteAtiva: number,
 * }} PedidoNaTela
 */

const SERVICO_INICIAL = 'corte';

/** @returns {import('../domain/formas.js').ParteDoTerreno} */
export const criarParte = (forma = FORMA_PADRAO) => ({ forma, medidas: [] });

/** @returns {PedidoNaTela} */
export function criarPedidoVazio() {
  return {
    id: null,
    cliente: '',
    endereco: '',
    partes: [criarParte()],
    parteAtiva: 0,
    servicosSelecionados: [SERVICO_INICIAL],
    quantidades: {},
    dificuldade: DIFICULDADE_PADRAO,
    deslocamento: '',
    descarte: '',
  };
}

/** Pedido mostrado na primeira vez que o app abre, para não começar com a tela vazia. */
export function criarPedidoDeExemplo() {
  return {
    ...criarPedidoVazio(),
    partes: [{ forma: 'retangulo', medidas: [12, 8] }],
    dificuldade: 'matoAlto',
    deslocamento: 20,
  };
}

/**
 * Valida um pedido vindo do armazenamento (rascunho ou histórico).
 * Qualquer campo estranho volta ao valor de um pedido vazio.
 *
 * @param {unknown} dados
 * @returns {PedidoNaTela}
 */
export function normalizarPedido(dados) {
  const vazio = criarPedidoVazio();
  if (!dados || typeof dados !== 'object') return vazio;

  const partes = Array.isArray(dados.partes)
    ? dados.partes
        .filter((parte) => parte && FORMAS[parte.forma] && Array.isArray(parte.medidas))
        .map((parte) => ({ forma: parte.forma, medidas: [...parte.medidas] }))
    : [];
  const partesValidas = partes.length ? partes : vazio.partes;
  const texto = (valor, padrao) => (typeof valor === 'string' || typeof valor === 'number' ? valor : padrao);

  return {
    id: typeof dados.id === 'string' ? dados.id : null,
    cliente: typeof dados.cliente === 'string' ? dados.cliente : '',
    endereco: typeof dados.endereco === 'string' ? dados.endereco : '',
    partes: partesValidas,
    parteAtiva: Number.isInteger(dados.parteAtiva) && dados.parteAtiva < partesValidas.length ? dados.parteAtiva : 0,
    servicosSelecionados: Array.isArray(dados.servicosSelecionados)
      ? dados.servicosSelecionados.filter((id) => typeof id === 'string')
      : vazio.servicosSelecionados,
    quantidades: dados.quantidades && typeof dados.quantidades === 'object' ? { ...dados.quantidades } : {},
    dificuldade: DIFICULDADES.some((d) => d.id === dados.dificuldade) ? dados.dificuldade : DIFICULDADE_PADRAO,
    deslocamento: texto(dados.deslocamento, ''),
    descarte: texto(dados.descarte, ''),
  };
}

/** @param {PedidoNaTela} pedido @param {Partial<PedidoNaTela>} mudancas */
export const alterarCampos = (pedido, mudancas) => ({ ...pedido, ...mudancas });

/** @param {PedidoNaTela} pedido */
export const adicionarParte = (pedido) => ({
  ...pedido,
  partes: [...pedido.partes, criarParte()],
  parteAtiva: pedido.partes.length,
});

/** Remove uma parte; o terreno sempre fica com pelo menos uma. */
export function removerParte(pedido, indice) {
  if (pedido.partes.length <= 1) return pedido;
  return { ...pedido, partes: pedido.partes.filter((_, i) => i !== indice), parteAtiva: 0 };
}

/** Troca o formato de uma parte e limpa as medidas (os campos mudam). */
export function trocarForma(pedido, indice, forma) {
  return {
    ...pedido,
    partes: pedido.partes.map((parte, i) => (i === indice ? criarParte(forma) : parte)),
    parteAtiva: indice,
  };
}

export function alterarMedida(pedido, indice, posicao, valor) {
  return {
    ...pedido,
    partes: pedido.partes.map((parte, i) => {
      if (i !== indice) return parte;
      // Preenche com '' para não criar "buracos" na lista quando a 2ª medida é digitada antes da 1ª.
      const tamanho = Math.max(parte.medidas.length, posicao + 1);
      const medidas = Array.from({ length: tamanho }, (_, i) => parte.medidas[i] ?? '');
      medidas[posicao] = valor;
      return { ...parte, medidas };
    }),
    parteAtiva: indice,
  };
}

export const selecionarParte = (pedido, indice) => ({ ...pedido, parteAtiva: indice });

export function alternarServico(pedido, idDoServico, marcado) {
  const semEle = pedido.servicosSelecionados.filter((id) => id !== idDoServico);
  return { ...pedido, servicosSelecionados: marcado ? [...semEle, idDoServico] : semEle };
}

export const alterarQuantidade = (pedido, idDoServico, valor) => ({
  ...pedido,
  quantidades: { ...pedido.quantidades, [idDoServico]: valor },
});
