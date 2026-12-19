import { criarCatalogoPadrao, mesclarCatalogo } from './catalogo.js';

/**
 * Tabela de preços e configurações do negócio.
 * Os valores de CONFIG_PADRAO são de exemplo: o usuário ajusta pela tela
 * e a versão dele fica salva no aparelho.
 */

export const UNIDADES = Object.freeze({
  METRO_QUADRADO: 'm2',
  METRO_LINEAR: 'm',
  PLANTA: 'planta',
  SERVICO: 'serviço',
});

/**
 * @typedef {Object} Servico
 * @property {string} id
 * @property {string} nome
 * @property {number} preco     Preço por unidade (R$).
 * @property {string} unidade   Um dos valores de UNIDADES.
 */

/**
 * @typedef {Object} Configuracao
 * @property {Servico[]} servicos
 * @property {number} valorMinimo   Nenhum orçamento sai abaixo disso.
 * @property {Record<string, number>} fatores  Multiplicador por dificuldade do terreno.
 * @property {{telefone: string, pix: string}} contato
 * @property {import('./catalogo.js').ItemDoCatalogo[]} catalogo  Espécies e materiais com preço por unidade.
 */

export const DIFICULDADES = Object.freeze([
  { id: 'normal', nome: 'Normal', descricao: 'grama baixa' },
  { id: 'matoAlto', nome: 'Mato alto', descricao: 'mais trabalho' },
  { id: 'dificil', nome: 'Difícil', descricao: 'declive, entulho' },
]);

export const DIFICULDADE_PADRAO = 'normal';

/** Congela o objeto e tudo dentro dele, para o padrão nunca ser alterado sem querer. */
function congelarProfundo(objeto) {
  Object.values(objeto).forEach((valor) => {
    if (valor && typeof valor === 'object') congelarProfundo(valor);
  });
  return Object.freeze(objeto);
}

/** @type {Readonly<Configuracao>} */
export const CONFIG_PADRAO = congelarProfundo({
  servicos: [
    { id: 'corte', nome: 'Corte de grama', preco: 1, unidade: UNIDADES.METRO_QUADRADO },
    { id: 'rocada', nome: 'Roçada alta (terreno)', preco: 1.5, unidade: UNIDADES.METRO_QUADRADO },
    { id: 'plantio', nome: 'Plantio de grama', preco: 12, unidade: UNIDADES.METRO_QUADRADO },
    { id: 'poda', nome: 'Podas', preco: 30, unidade: UNIDADES.PLANTA },
    { id: 'poda-buxinho', nome: 'Poda de buxinho', preco: 7, unidade: UNIDADES.PLANTA },
    { id: 'plantas', nome: 'Plantio de plantas', preco: 15, unidade: UNIDADES.PLANTA },
    { id: 'plantas-vaso', nome: 'Plantio de plantas em vaso', preco: 0, unidade: UNIDADES.PLANTA },
    { id: 'remocao', nome: 'Remoção', preco: 0, unidade: UNIDADES.SERVICO },
    { id: 'seixo', nome: 'Aplicação de seixo', preco: 50, unidade: UNIDADES.SERVICO },
    { id: 'limitador', nome: 'Aplicação do limitador', preco: 5, unidade: UNIDADES.METRO_LINEAR },
    { id: 'manta-bidim', nome: 'Aplicação de manta bidim', preco: 5, unidade: UNIDADES.METRO_LINEAR },
  ],
  valorMinimo: 80,
  fatores: { normal: 1, matoAlto: 1.3, dificil: 1.6 },
  contato: { telefone: '', pix: '' },
  catalogo: criarCatalogoPadrao(),
});

/** @returns {Configuracao} cópia editável da configuração padrão */
export function criarConfigPadrao() {
  return structuredClone(CONFIG_PADRAO);
}

const ehNumeroValido = (valor, minimo) => typeof valor === 'number' && Number.isFinite(valor) && valor >= minimo;
const ehTextoPreenchido = (valor) => typeof valor === 'string' && valor.trim() !== '';

/**
 * Junta a configuração salva no aparelho com a padrão.
 * - Serviços novos do padrão aparecem mesmo para quem já tinha config salva.
 * - Valores corrompidos ou inválidos voltam para o padrão.
 * - A unidade de cada serviço sempre vem do padrão (não é editável).
 *
 * @param {unknown} entrada
 * @returns {Configuracao}
 */
export function mesclarComPadrao(entrada) {
  const padrao = criarConfigPadrao();
  if (!entrada || typeof entrada !== 'object') return padrao;
  const salva = /** @type {Record<string, any>} */ (entrada);

  const servicosSalvos = Array.isArray(salva.servicos) ? salva.servicos : [];
  const servicos = padrao.servicos.map((servicoPadrao) => {
    const salvo = servicosSalvos.find((s) => s && s.id === servicoPadrao.id) ?? {};
    return {
      ...servicoPadrao,
      nome: ehTextoPreenchido(salvo.nome) ? salvo.nome : servicoPadrao.nome,
      preco: ehNumeroValido(salvo.preco, 0) ? salvo.preco : servicoPadrao.preco,
    };
  });

  const fatoresSalvos = salva.fatores ?? {};
  const fatores = Object.fromEntries(
    Object.entries(padrao.fatores).map(([id, fatorPadrao]) => [
      id,
      ehNumeroValido(fatoresSalvos[id], 1) ? fatoresSalvos[id] : fatorPadrao,
    ]),
  );

  const contatoSalvo = salva.contato ?? {};
  return {
    servicos,
    valorMinimo: ehNumeroValido(salva.valorMinimo, 0) ? salva.valorMinimo : padrao.valorMinimo,
    fatores,
    contato: {
      telefone: typeof contatoSalvo.telefone === 'string' ? contatoSalvo.telefone : '',
      pix: typeof contatoSalvo.pix === 'string' ? contatoSalvo.pix : '',
    },
    catalogo: mesclarCatalogo(salva.catalogo),
  };
}

/**
 * Só o que muda o valor de um orçamento (preços, mínimo, fatores e o que o catálogo tem de preço ou custo),
 * sem telefone nem Pix. É a cópia que o orçamento guarda ao ser salvo, para reabrir com os valores da época.
 * `mesclarComPadrao` completa o resto na hora de usar.
 *
 * @param {Configuracao} config
 * @returns {Configuracao}
 */
export function resumirPrecos(config) {
  return {
    servicos: config.servicos.map(({ id, nome, preco, unidade }) => ({ id, nome, preco, unidade })),
    valorMinimo: config.valorMinimo,
    fatores: { ...config.fatores },
    contato: { telefone: '', pix: '' },
    catalogo: config.catalogo
      .filter((item) => item.preco !== null || item.custo !== null)
      .map(({ id, nome, categoria, unidade, preco, custo }) => ({ id, nome, categoria, unidade, preco, custo })),
  };
}

/** @param {Servico} servico */
export const cobraPorArea = (servico) => servico.unidade === UNIDADES.METRO_QUADRADO;

/** Serviço cobrado por metro linear (ex.: limitador): o usuário digita os metros, sem fator de dificuldade. */
export const cobraPorMetro = (servico) => servico.unidade === UNIDADES.METRO_LINEAR;

/** @param {Servico} servico @returns {string} ex.: "/m²" ou "/planta" */
export const rotuloDaUnidade = (servico) => (cobraPorArea(servico) ? '/m²' : `/${servico.unidade}`);

/**
 * @param {Configuracao} config
 * @param {string} idDaDificuldade
 * @returns {number}
 */
export const fatorDaDificuldade = (config, idDaDificuldade) => config.fatores[idDaDificuldade] ?? 1;
