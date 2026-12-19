/**
 * Ações do usuário: salvar, copiar, novo orçamento, abrir/apagar do histórico.
 * Separado do main.js para manter o arquivo dentro do limite de linhas.
 */
import {
  salvarNoHistorico,
  criarRegistro,
  atualizarNoHistorico,
  apagarOrcamento,
  avisoDeLimite,
} from '../domain/historico.js';
import { STATUS, marcarComoEnviado } from '../domain/status.js';
import { formatarMoeda } from '../shared/formatacao.js';
import * as Pedido from './pedido.js';
import { ULTIMO_PASSO } from './navegacao.js';
import { CHAVES } from '../infra/armazenamento.js';
import { copiarTexto } from '../ui/area-de-transferencia.js';

/**
 * O estado muda o tempo todo, por isso chega por funções: cada ação lê o que vale na hora.
 *
 * @typedef {Object} AcoesDeps
 * @property {() => ReturnType<typeof Pedido.criarPedidoVazio>} obterPedido
 * @property {() => ReturnType<typeof import('../domain/orcamento.js').calcularOrcamento>} obterResultado
 * @property {() => import('../domain/precos.js').Configuracao} obterConfig  a tabela de preços de hoje
 * @property {() => ReturnType<typeof import('../domain/historico.js').normalizarHistorico>} obterHistorico
 * @property {(novoHistorico: ReturnType<AcoesDeps['obterHistorico']>) => void} gravarHistorico
 * @property {(novoPedido: ReturnType<AcoesDeps['obterPedido']>) => void} substituirPedido
 * @property {(novoPedido: ReturnType<AcoesDeps['obterPedido']>) => void} alterarPedido
 * @property {(passo: number) => void} irParaPasso
 * @property {import('../ui/tela.js').Tela} tela
 * @property {ReturnType<typeof import('../ui/aviso.js').criarAviso>} aviso
 * @property {ReturnType<typeof import('../infra/armazenamento.js').criarArmazenamento>} armazenamento
 */

/**
 * @param {AcoesDeps} deps
 * @param {{silencioso?: boolean, enviado?: boolean}} [opcoes] enviado: copiou ou mandou no WhatsApp
 */
function salvar(deps, { silencioso = false, enviado = false } = {}) {
  const resultado = deps.obterResultado();
  if (!resultado.total) {
    if (!silencioso) deps.aviso.mostrar('Preencha medidas e serviço antes de salvar.');
    return;
  }
  const pedido = deps.obterPedido();
  const id = /** @type {string} */ (pedido.id);
  // O registro leva os preços do cálculo: depois de enviado, reabrir mostra o valor que o cliente recebeu.
  const paraSalvar = Pedido.comPrecosParaSalvar({ ...pedido, id }, deps.obterConfig());
  const salvo = salvarNoHistorico(deps.obterHistorico(), criarRegistro(paraSalvar, resultado));
  deps.gravarHistorico(enviado ? atualizarNoHistorico(salvo, id, (registro) => marcarComoEnviado(registro)) : salvo);
  deps.armazenamento.gravar(CHAVES.RASCUNHO, pedido);
  if (silencioso) return;
  const limite = avisoDeLimite(deps.obterHistorico().length);
  deps.aviso.mostrar(limite ? `Orçamento salvo ✓ ${limite}` : 'Orçamento salvo ✓');
}

/** @param {AcoesDeps} deps */
async function copiar(deps) {
  const { tela, aviso } = deps;
  salvar(deps, { silencioso: true, enviado: true });
  if (await copiarTexto(tela.mensagem.value)) {
    aviso.mostrar('Orçamento copiado! É só colar no WhatsApp.');
    return;
  }
  tela.detalhesMensagem.open = true;
  tela.mensagem.select();
  aviso.mostrar('Selecionei o texto: copie com Ctrl+C ou segurando o dedo.');
}

/** @param {AcoesDeps} deps */
function comecarNovo(deps) {
  const anterior = deps.obterPedido();
  deps.substituirPedido(Pedido.criarPedidoVazio());
  deps.irParaPasso(0);
  document.getElementById('medida-0-0')?.focus({ preventScroll: true });
  deps.aviso.mostrar('Começando um orçamento novo.', { aoDesfazer: () => deps.substituirPedido(anterior) });
}

/**
 * @param {AcoesDeps} deps
 * @param {string} id
 */
function abrir(deps, id) {
  const registro = deps.obterHistorico().find((item) => item.id === id);
  if (!registro) return;
  // Depois de enviado, o orçamento reabre com os preços da época (o cliente já viu esse valor).
  // Ainda não enviado: vale a tabela de hoje.
  const congelado = registro.status !== STATUS.SALVO;
  const precos = congelado ? (/** @type {any} */ (registro.pedido).precos ?? null) : null;
  deps.substituirPedido({ ...registro.pedido, id: registro.id, precos });
  deps.irParaPasso(ULTIMO_PASSO);
  deps.aviso.mostrar(mensagemDeAbertura(registro, precos !== null, deps.obterResultado().total));
}

/**
 * @param {import('../domain/historico.js').RegistroDoHistorico} registro
 * @param {boolean} comPrecosDaEpoca
 * @param {number} totalAgora
 */
function mensagemDeAbertura(registro, comPrecosDaEpoca, totalAgora) {
  const base = 'Orçamento aberto. Salvar atualiza o mesmo orçamento.';
  if (comPrecosDaEpoca) return `${base} Os valores são os da época do envio.`;
  if (totalAgora === registro.total) return base;
  return `${base} O valor mudou: era ${formatarMoeda(registro.total)}, agora ${formatarMoeda(totalAgora)} pela tabela de hoje.`;
}

/**
 * @param {AcoesDeps} deps
 * @param {string} id
 */
function apagar(deps, id) {
  const apagado = apagarOrcamento(deps.obterHistorico(), deps.obterPedido(), id);
  if (!apagado) return;
  // Grava o histórico antes: o pedido procura nele a data de criação que vai na mensagem.
  const aplicar = (estado) => {
    deps.gravarHistorico(estado.historico);
    deps.alterarPedido(estado.pedido);
  };
  aplicar(apagado);
  deps.aviso.mostrar('Orçamento apagado.', {
    aoDesfazer: () => aplicar(apagado.desfazer(deps.obterHistorico(), deps.obterPedido())),
  });
}

/** @param {AcoesDeps} deps */
export function criarAcoes(deps) {
  return {
    /** @param {{silencioso?: boolean, enviado?: boolean}} [opcoes] */
    salvarOrcamento: (opcoes) => salvar(deps, opcoes),
    copiarOrcamento: () => copiar(deps),
    comecarNovoOrcamento: () => comecarNovo(deps),
    /** @param {string} id */
    abrirDoHistorico: (id) => abrir(deps, id),
    /** @param {string} id */
    apagarDoHistorico: (id) => apagar(deps, id),
  };
}
