/**
 * Em qual aba e em qual passo do orçamento o usuário está.
 * Funções puras e imutáveis, como em pedido.js: quem mexe na tela é ui/navegacao.js.
 */

/**
 * @typedef {Object} Passo
 * @property {string} id
 * @property {string} nome      Título do topo no passo.
 * @property {string} proximo   Texto do botão que leva ao passo seguinte.
 */

/** @type {readonly Readonly<Passo>[]} */
export const PASSOS = Object.freeze([
  { id: 'terreno', nome: 'Terreno', proximo: 'Próximo: Serviço' },
  { id: 'servico', nome: 'Serviço', proximo: 'Próximo: Plantas' },
  { id: 'plantas', nome: 'Plantas', proximo: 'Próximo: Extras' },
  { id: 'extras', nome: 'Extras', proximo: 'Ver orçamento' },
  { id: 'enviar', nome: 'Enviar', proximo: '' },
]);

export const ABAS = Object.freeze({
  ORCAMENTO: 'orcamento',
  SALVOS: 'salvos',
  AGENDA: 'agenda',
  RENDIMENTOS: 'rendimentos',
  PRECOS: 'precos',
  CONTA: 'conta',
});

export const ULTIMO_PASSO = PASSOS.length - 1;

/** Título do topo da tela para cada aba (no orçamento, vale o nome do passo). */
const TITULOS = Object.freeze({
  [ABAS.SALVOS]: 'Orçamentos salvos',
  [ABAS.AGENDA]: 'Agenda',
  [ABAS.RENDIMENTOS]: 'Rendimentos',
  [ABAS.PRECOS]: 'Meus preços',
  [ABAS.CONTA]: 'Minha conta',
});

/**
 * @typedef {Object} Navegacao
 * @property {string} aba     Um dos valores de ABAS.
 * @property {number} passo   Índice em PASSOS (só vale na aba de orçamento).
 */

/** @returns {Navegacao} */
export const criarNavegacao = () => ({ aba: ABAS.ORCAMENTO, passo: 0 });

const ehAba = (valor) => Object.values(ABAS).includes(valor);
const limitarPasso = (passo) => Math.min(Math.max(Math.trunc(passo) || 0, 0), ULTIMO_PASSO);

/**
 * Valida a navegação vinda do armazenamento.
 * @param {unknown} entrada
 * @returns {Navegacao}
 */
export function normalizarNavegacao(entrada) {
  if (!entrada || typeof entrada !== 'object') return criarNavegacao();
  const dados = /** @type {Record<string, unknown>} */ (entrada);
  return {
    aba: ehAba(dados.aba) ? /** @type {string} */ (dados.aba) : ABAS.ORCAMENTO,
    passo: typeof dados.passo === 'number' ? limitarPasso(dados.passo) : 0,
  };
}

/** Vai para um passo do orçamento (e para a aba de orçamento, se estiver em outra). */
export const irParaPasso = (_navegacao, passo) => ({ aba: ABAS.ORCAMENTO, passo: limitarPasso(passo) });

/** @param {Navegacao} navegacao */
export const avancar = (navegacao) => irParaPasso(navegacao, navegacao.passo + 1);

/** @param {Navegacao} navegacao */
export const voltar = (navegacao) => irParaPasso(navegacao, navegacao.passo - 1);

/**
 * Troca de aba guardando o passo, para voltar ao orçamento onde parou.
 * @param {Navegacao} navegacao
 * @param {string} aba
 */
export const trocarAba = (navegacao, aba) => (ehAba(aba) ? { ...navegacao, aba } : navegacao);

/**
 * O que a tela precisa saber para se desenhar.
 * @param {Navegacao} navegacao
 */
export function descreverNavegacao(navegacao) {
  const noOrcamento = navegacao.aba === ABAS.ORCAMENTO;
  const ultimo = navegacao.passo === ULTIMO_PASSO;
  const tituloDoPasso = ultimo ? 'Orçamento pronto' : PASSOS[navegacao.passo].nome;
  return {
    titulo: noOrcamento ? tituloDoPasso : TITULOS[navegacao.aba],
    contagem: noOrcamento ? `${navegacao.passo + 1} de ${PASSOS.length}` : '',
    mostrarPassos: noOrcamento,
    mostrarVoltar: noOrcamento && navegacao.passo > 0,
    mostrarBarraDoTotal: noOrcamento && !ultimo,
    textoDoProximo: PASSOS[navegacao.passo].proximo,
  };
}
