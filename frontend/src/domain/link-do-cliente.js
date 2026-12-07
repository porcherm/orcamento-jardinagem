/**
 * Link que vai pro cliente ver o orçamento e aprovar pelo WhatsApp.
 *
 * Sem servidor, o orçamento viaja dentro do próprio link (depois do "#ver=").
 * O que vem do link é tratado como dado de fora: tudo é validado e limitado antes de aparecer.
 * Atenção: qualquer pessoa pode montar um link assim; a aprovação vale pelo WhatsApp com o Cristiano.
 */
import { NOME_DO_NEGOCIO } from './mensagem.js';
import { formatarMoeda } from '../shared/formatacao.js';

export const PREFIXO_DO_LINK = '#ver=';
const VERSAO = 1;
const MAX_TEXTO = 120;
const MAX_ITENS = 20;

/**
 * @typedef {Object} OrcamentoDoCliente
 * @property {string} codigo
 * @property {string} cliente
 * @property {string} endereco
 * @property {number} area
 * @property {{descricao: string, valor: number, aCombinar: boolean}[]} itens
 * @property {number} total
 * @property {boolean} minimo     se foi cobrado o valor mínimo
 * @property {string} telefone   do Cristiano, para o botão Aprovar
 * @property {string} pix
 * @property {number} data       timestamp
 */

/**
 * @param {{codigo: string, cliente: string, endereco: string, resultado: import('./orcamento.js').ResultadoDoOrcamento,
 *   contato: {telefone: string, pix: string}, data: number}} dados
 * @returns {OrcamentoDoCliente}
 */
export function criarOrcamentoDoCliente({ codigo, cliente, endereco, resultado, contato, data }) {
  return normalizar({
    codigo,
    cliente,
    endereco,
    area: resultado.areaTotal,
    itens: resultado.itens.map(({ descricao, valor, aCombinar }) => ({
      descricao,
      valor,
      aCombinar: aCombinar === true,
    })),
    total: resultado.total,
    minimo: resultado.valorMinimoAplicado,
    telefone: contato.telefone,
    pix: contato.pix,
    data,
  });
}

/** Chaves curtas deixam o link menor. */
const PARA_CURTO = {
  codigo: 'c',
  cliente: 'n',
  endereco: 'e',
  area: 'a',
  total: 't',
  minimo: 'm',
  telefone: 'f',
  pix: 'p',
  data: 'd',
};

/**
 * @param {string} base   endereço do app, ex.: https://porcherm.github.io/orcamento-jardinagem/
 * @param {OrcamentoDoCliente} orcamento
 * @returns {string}
 */
export function criarLinkDoCliente(base, orcamento) {
  const curto = Object.fromEntries(Object.entries(PARA_CURTO).map(([longo, chave]) => [chave, orcamento[longo]]));
  const json = JSON.stringify({
    v: VERSAO,
    ...curto,
    i: orcamento.itens.map((item) => (item.aCombinar ? [item.descricao, item.valor, 1] : [item.descricao, item.valor])),
  });
  return `${base.split('#')[0]}${PREFIXO_DO_LINK}${paraBase64Url(json)}`;
}

/**
 * @param {string} hash  location.hash
 * @returns {OrcamentoDoCliente|null} null se o link estiver quebrado ou adulterado
 */
export function lerLinkDoCliente(hash) {
  if (!ehLinkDoCliente(hash)) return null;
  try {
    const dados = JSON.parse(deBase64Url(hash.slice(PREFIXO_DO_LINK.length)));
    if (!dados || dados.v !== VERSAO || !Array.isArray(dados.i)) return null;
    const longo = Object.fromEntries(Object.entries(PARA_CURTO).map(([nome, chave]) => [nome, dados[chave]]));
    const itens = dados.i.map((item) =>
      Array.isArray(item) ? { descricao: item[0], valor: item[1], aCombinar: item[2] === 1 } : null,
    );
    return normalizar({ ...longo, itens });
  } catch {
    return null;
  }
}

/** @param {string} hash */
export const ehLinkDoCliente = (hash) => typeof hash === 'string' && hash.startsWith(PREFIXO_DO_LINK);

const texto = (valor) => (typeof valor === 'string' ? valor.trim().slice(0, MAX_TEXTO) : '');
const valorValido = (valor) => (typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 ? valor : 0);

/** @returns {OrcamentoDoCliente} */
function normalizar(dados) {
  const itens = (Array.isArray(dados.itens) ? dados.itens : [])
    .filter((item) => item && typeof item.descricao === 'string')
    .slice(0, MAX_ITENS)
    .map((item) => ({
      descricao: texto(item.descricao),
      valor: valorValido(item.valor),
      aCombinar: item.aCombinar === true,
    }));
  return {
    codigo: texto(dados.codigo)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 12),
    cliente: texto(dados.cliente),
    endereco: texto(dados.endereco),
    area: valorValido(dados.area),
    itens,
    total: valorValido(dados.total),
    minimo: dados.minimo === true,
    telefone: texto(dados.telefone),
    pix: texto(dados.pix),
    data: valorValido(dados.data),
  };
}

/** UTF-8 → base64 sem "+", "/" e "=" (seguro dentro de link). */
function paraBase64Url(textoPuro) {
  const bytes = new TextEncoder().encode(textoPuro);
  let binario = '';
  bytes.forEach((byte) => (binario += String.fromCharCode(byte)));
  return btoa(binario).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function deBase64Url(codificado) {
  const base64 = codificado.replaceAll('-', '+').replaceAll('_', '/');
  const binario = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binario, (letra) => letra.charCodeAt(0)));
}

/**
 * Telefone como o WhatsApp entende: só números, com 55 do Brasil.
 * "(51) 99999-0000" → "5551999990000". Devolve '' se não parecer um telefone.
 * @param {string} telefone
 * @returns {string}
 */
export function telefoneParaWhatsApp(telefone) {
  const numeros = String(telefone ?? '').replace(/\D/g, '');
  if (numeros.length === 10 || numeros.length === 11) return `55${numeros}`;
  if ((numeros.length === 12 || numeros.length === 13) && numeros.startsWith('55')) return numeros;
  return '';
}

/**
 * Botões da tela do cliente: abrem o WhatsApp do Cristiano com a mensagem pronta.
 * Sem telefone configurado, o WhatsApp pede para escolher o contato.
 * @param {OrcamentoDoCliente} orcamento
 * @param {'aprovar'|'duvida'} intencao
 */
export function criarLinkDeResposta(orcamento, intencao) {
  const referencia = `o orçamento ${orcamento.codigo} (${formatarMoeda(orcamento.total)})`;
  const mensagem =
    intencao === 'aprovar'
      ? `Olá! Aprovo ${referencia} da ${NOME_DO_NEGOCIO}.`
      : `Olá! Tenho uma dúvida sobre ${referencia}.`;
  return `https://wa.me/${telefoneParaWhatsApp(orcamento.telefone)}?text=${encodeURIComponent(mensagem)}`;
}
