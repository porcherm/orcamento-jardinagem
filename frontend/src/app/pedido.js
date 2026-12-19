/**
 * Estado do orçamento que está sendo preenchido na tela.
 * Todas as funções de alteração são imutáveis: devolvem um pedido novo.
 * Isso deixa o "Desfazer" trivial e facilita os testes.
 */
import { FORMAS, FORMA_PADRAO } from '../domain/formas.js';
import { DIFICULDADES, DIFICULDADE_PADRAO, mesclarComPadrao, resumirPrecos } from '../domain/precos.js';
import { quantidadeDoServico } from '../domain/orcamento.js';
import { paraNumeroPositivo } from '../shared/numeros.js';

/**
 * @typedef {import('../domain/orcamento.js').Pedido & {
 *   id: string|null,
 *   cliente: string,
 *   endereco: string,
 *   parteAtiva: number,
 *   usarRota: boolean,
 *   partida: string,
 *   chegada: string,
 *   km: number,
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
    frete: '',
    materiais: {},
    precos: null,
    usarRota: false,
    partida: '',
    chegada: '',
    km: 0,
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
 * @param {unknown} entrada
 * @returns {PedidoNaTela}
 */
export function normalizarPedido(entrada) {
  const vazio = criarPedidoVazio();
  if (!ehObjeto(entrada)) return vazio;
  const dados = /** @type {Record<string, any>} */ (entrada);

  const partes = normalizarPartes(dados.partes, vazio.partes);
  return {
    id: textoOu(dados.id, null),
    cliente: textoOu(dados.cliente, ''),
    endereco: textoOu(dados.endereco, ''),
    partes,
    parteAtiva: Number.isInteger(dados.parteAtiva) && dados.parteAtiva < partes.length ? dados.parteAtiva : 0,
    servicosSelecionados: Array.isArray(dados.servicosSelecionados)
      ? dados.servicosSelecionados.filter((id) => typeof id === 'string')
      : vazio.servicosSelecionados,
    quantidades: ehObjeto(dados.quantidades) ? { ...dados.quantidades } : {},
    dificuldade: DIFICULDADES.some((d) => d.id === dados.dificuldade) ? dados.dificuldade : DIFICULDADE_PADRAO,
    deslocamento: valorDigitadoOu(dados.deslocamento, ''),
    descarte: valorDigitadoOu(dados.descarte, ''),
    frete: valorDigitadoOu(dados.frete, ''),
    materiais: ehObjeto(dados.materiais) ? normalizarMateriais(dados.materiais) : {},
    precos: ehObjeto(dados.precos) ? mesclarComPadrao(dados.precos) : null,
    usarRota: dados.usarRota === true,
    partida: textoOu(dados.partida, ''),
    chegada: textoOu(dados.chegada, ''),
    km: paraNumeroPositivo(dados.km),
  };
}

const ehObjeto = (valor) => Boolean(valor) && typeof valor === 'object';
const normalizarMateriais = (materiais) =>
  Object.fromEntries(
    Object.entries(materiais).filter(([, quantidade]) => ['string', 'number'].includes(typeof quantidade)),
  );
const textoOu = (valor, padrao) => (typeof valor === 'string' ? valor : padrao);
const valorDigitadoOu = (valor, padrao) => (typeof valor === 'string' || typeof valor === 'number' ? valor : padrao);

/** Mantém só as partes com forma conhecida; se não sobrar nenhuma, usa o padrão. */
function normalizarPartes(partes, padrao) {
  if (!Array.isArray(partes)) return padrao;
  const validas = partes
    .filter((parte) => ehObjeto(parte) && FORMAS[parte.forma] && Array.isArray(parte.medidas))
    .map((parte) => ({ forma: parte.forma, medidas: [...parte.medidas] }));
  return validas.length ? validas : padrao;
}

/**
 * Pedido pronto para ir ao histórico: leva junto os preços que valeram no cálculo (os da época do envio, se o
 * pedido já tinha, ou os de hoje), na forma enxuta.
 * @template {{precos?: import('../domain/precos.js').Configuracao|null}} P
 * @param {P} pedido
 * @param {import('../domain/precos.js').Configuracao} configDeHoje
 */
export const comPrecosParaSalvar = (pedido, configDeHoje) => ({
  ...pedido,
  precos: resumirPrecos(pedido.precos ?? configDeHoje),
});

/** Volta a calcular com a tabela de hoje (o orçamento deixa de guardar os valores da época). */
export const usarPrecosDeHoje = (pedido) => ({ ...pedido, precos: null });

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
      const medidas = Array.from({ length: tamanho }, (_, posicaoAtual) => parte.medidas[posicaoAtual] ?? '');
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

/** Botões − e + da quantidade de plantas: soma (ou tira) e nunca fica abaixo de zero. */
export function somarQuantidade(pedido, idDoServico, diferenca) {
  const nova = Math.max(0, quantidadeDoServico(pedido, idDoServico) + diferenca);
  return alterarQuantidade(pedido, idDoServico, nova);
}

/** Quantidade digitada de uma planta/material do catálogo (0 ou vazio tira do orçamento). */
export const alterarMaterial = (pedido, idDoItem, valor) => ({
  ...pedido,
  materiais: { ...pedido.materiais, [idDoItem]: valor },
});
