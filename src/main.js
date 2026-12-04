/**
 * Ponto de entrada: liga a tela às regras de negócio.
 * Aqui só existe "quando acontecer X na tela, atualize o estado e redesenhe".
 * Nenhuma regra de cálculo deve morar neste arquivo.
 */
import { calcularOrcamento } from './domain/orcamento.js';
import { criarLinkDoWhatsApp, montarMensagem } from './domain/mensagem.js';
import { criarConfigPadrao, mesclarComPadrao } from './domain/precos.js';
import {
  criarRegistro,
  filtrarHistorico,
  gerarIdDeOrcamento,
  normalizarHistorico,
  removerDoHistorico,
  restaurarNoHistorico,
  salvarNoHistorico,
} from './domain/historico.js';
import * as Pedido from './app/pedido.js';
import { ULTIMO_PASSO, normalizarNavegacao } from './app/navegacao.js';
import { CHAVES, criarArmazenamento } from './infra/armazenamento.js';
import { calcularAreaDaParte } from './domain/formas.js';
import { numeroParaCampo, paraNumeroPositivo } from './shared/numeros.js';
import { formatarMoeda, formatarNumero } from './shared/formatacao.js';
import * as Componentes from './ui/componentes.js';
import { gerarSvgDoTerreno } from './ui/desenho-terreno.js';
import { criarAviso } from './ui/aviso.js';
import { elementosEm, obterElementosDaTela } from './ui/tela.js';
import { criarNavegacaoDaTela } from './ui/navegacao.js';
import { registrarServiceWorker } from './infra/service-worker.js';
import { iniciarLogin } from './ui/login.js';

const tela = obterElementosDaTela();

const armazenamento = criarArmazenamento();
const aviso = criarAviso(tela.aviso);

let config = mesclarComPadrao(armazenamento.ler(CHAVES.CONFIGURACAO, null));
let historico = normalizarHistorico(armazenamento.ler(CHAVES.HISTORICO, []));
let pedido = carregarRascunho();
let resultado = calcularOrcamento(pedido, config);

const navegacao = criarNavegacaoDaTela(tela, {
  inicial: normalizarNavegacao(armazenamento.ler(CHAVES.NAVEGACAO, null)),
  aoMudar: (estado) => armazenamento.gravar(CHAVES.NAVEGACAO, estado),
});

// ---------- Estado ----------

function carregarRascunho() {
  const rascunho = armazenamento.ler(CHAVES.RASCUNHO, null);
  return rascunho ? Pedido.normalizarPedido(rascunho) : Pedido.criarPedidoDeExemplo();
}

/** Troca o pedido inteiro (abrir do histórico, novo, desfazer) e redesenha tudo. */
function substituirPedido(novoPedido) {
  pedido = Pedido.normalizarPedido(novoPedido);
  desenharFormulario();
  atualizarResultado();
  desenharHistorico();
}

/** Mudança pequena: só recalcula, sem redesenhar campos (o cursor não pula). */
function alterarPedido(novoPedido) {
  pedido = novoPedido;
  atualizarResultado();
}

function salvarConfig() {
  armazenamento.gravar(CHAVES.CONFIGURACAO, config);
}

function gravarHistorico(novoHistorico) {
  historico = novoHistorico;
  armazenamento.gravar(CHAVES.HISTORICO, historico);
  desenharHistorico();
}

// ---------- Desenho da tela ----------

function desenharFormulario() {
  tela.cliente.value = pedido.cliente;
  tela.endereco.value = pedido.endereco;
  tela.deslocamento.value = String(pedido.deslocamento);
  tela.descarte.value = String(pedido.descarte);
  desenharPartes();
  desenharServicos();
  tela.dificuldades.innerHTML = Componentes.renderizarDificuldades(config, pedido);
}

function desenharPartes() {
  tela.partes.innerHTML = Componentes.renderizarPartes(pedido);
}

function desenharServicos() {
  tela.servicos.innerHTML = Componentes.renderizarServicos(config, pedido);
}

function desenharConfiguracoes() {
  tela.telefone.value = config.contato.telefone;
  tela.pix.value = config.contato.pix;
  tela.valorMinimo.value = numeroParaCampo(config.valorMinimo);
  tela.fatores.forEach((campo) => {
    campo.value = numeroParaCampo(config.fatores[campo.dataset.fator ?? ''] ?? 1);
  });
  tela.tabelaPrecos.innerHTML = Componentes.renderizarTabelaDePrecos(config);
}

function atualizarResultado() {
  resultado = calcularOrcamento(pedido, config);

  tela.areaTotal.textContent = `${formatarNumero(resultado.areaTotal)} m²`;
  tela.total.textContent = formatarMoeda(resultado.total);
  tela.barraArea.textContent = `${formatarNumero(resultado.areaTotal)} m² · total`;
  tela.barraValor.textContent = formatarMoeda(resultado.total);
  tela.avisoMinimo.style.display = resultado.valorMinimoAplicado ? 'inline-block' : 'none';
  tela.detalhamento.innerHTML = Componentes.renderizarDetalhamento(resultado);
  elementosEm(tela.partes, '[data-area-da-parte]').forEach((elemento) => {
    const parte = pedido.partes[Number(elemento.dataset.areaDaParte)];
    elemento.textContent = parte ? `${formatarNumero(calcularAreaDaParte(parte))} m²` : '';
  });
  elementosEm(tela.partes, '.area').forEach((elemento) => {
    elemento.classList.toggle('on', Number(elemento.dataset.parte) === pedido.parteAtiva);
  });

  const mensagem = montarMensagem({ ...pedido, resultado, contato: config.contato });
  tela.mensagem.value = mensagem;
  tela.whatsapp.href = criarLinkDoWhatsApp(mensagem);

  desenharTerreno();
  armazenamento.gravar(CHAVES.RASCUNHO, pedido);
}

function desenharTerreno() {
  const { clientWidth: largura, clientHeight: altura } = tela.desenho;
  if (!largura) return;
  const parte = pedido.partes[pedido.parteAtiva] ?? pedido.partes[0];
  const titulo = `Parte ${pedido.parteAtiva + 1} de ${pedido.partes.length}`;
  tela.desenho.innerHTML = gerarSvgDoTerreno(parte, { largura, altura, titulo });
}

function desenharHistorico() {
  tela.contagemHistorico.textContent = historico.length ? `· ${historico.length}` : '';
  tela.listaHistorico.innerHTML = Componentes.renderizarHistorico(filtrarHistorico(historico, tela.busca.value), {
    idAtual: pedido.id,
    existeAlgumSalvo: historico.length > 0,
  });
}

// ---------- Ações ----------

function salvarOrcamento({ silencioso = false } = {}) {
  if (!resultado.total) {
    if (!silencioso) aviso.mostrar('Preencha medidas e serviço antes de salvar.');
    return;
  }
  const id = pedido.id ?? gerarIdDeOrcamento();
  pedido = { ...pedido, id };
  gravarHistorico(salvarNoHistorico(historico, criarRegistro({ ...pedido, id }, resultado)));
  armazenamento.gravar(CHAVES.RASCUNHO, pedido);
  if (!silencioso) aviso.mostrar('Orçamento salvo ✓');
}

async function copiarOrcamento() {
  salvarOrcamento({ silencioso: true });
  try {
    await navigator.clipboard.writeText(tela.mensagem.value);
    aviso.mostrar('Orçamento copiado! É só colar no WhatsApp.');
  } catch {
    tela.detalhesMensagem.open = true;
    tela.mensagem.select();
    aviso.mostrar('Selecionei o texto: copie com Ctrl+C ou segurando o dedo.');
  }
}

function comecarNovoOrcamento() {
  const anterior = pedido;
  substituirPedido(Pedido.criarPedidoVazio());
  navegacao.irParaPasso(0);
  document.getElementById('medida-0-0')?.focus({ preventScroll: true });
  aviso.mostrar('Começando um orçamento novo.', { aoDesfazer: () => substituirPedido(anterior) });
}

function abrirDoHistorico(id) {
  const registro = historico.find((item) => item.id === id);
  if (!registro) return;
  substituirPedido({ ...registro.pedido, id: registro.id });
  navegacao.irParaPasso(ULTIMO_PASSO);
  aviso.mostrar('Orçamento aberto. Salvar atualiza o mesmo orçamento.');
}

function apagarDoHistorico(id) {
  const { historico: semEle, removido, posicao } = removerDoHistorico(historico, id);
  if (!removido) return;
  if (pedido.id === id) pedido = { ...pedido, id: null };
  gravarHistorico(semEle);
  aviso.mostrar('Orçamento apagado.', {
    aoDesfazer: () => gravarHistorico(restaurarNoHistorico(historico, removido, posicao)),
  });
}

function aoMudarConfig() {
  salvarConfig();
  desenharServicos();
  tela.dificuldades.innerHTML = Componentes.renderizarDificuldades(config, pedido);
  atualizarResultado();
}

// ---------- Eventos ----------

/**
 * Os eventos são delegados (um ouvinte por lista), então o alvo é sempre um campo ou botão.
 * @param {Event} evento
 */
const alvoDoEvento = (evento) => /** @type {HTMLInputElement} */ (evento.target);

function registrarEventos() {
  registrarEventosDoCliente();
  registrarEventosDoTerreno();
  registrarEventosDosServicos();
  registrarEventosDasAcoes();
  registrarEventosDoHistorico();
  registrarEventosDasConfiguracoes();
  new ResizeObserver(desenharTerreno).observe(tela.desenho);
}

function registrarEventosDoCliente() {
  tela.cliente.addEventListener('input', () =>
    alterarPedido(Pedido.alterarCampos(pedido, { cliente: tela.cliente.value })),
  );
  tela.endereco.addEventListener('input', () =>
    alterarPedido(Pedido.alterarCampos(pedido, { endereco: tela.endereco.value })),
  );
  tela.deslocamento.addEventListener('input', () =>
    alterarPedido(Pedido.alterarCampos(pedido, { deslocamento: tela.deslocamento.value })),
  );
  tela.descarte.addEventListener('input', () =>
    alterarPedido(Pedido.alterarCampos(pedido, { descarte: tela.descarte.value })),
  );
}

function registrarEventosDoTerreno() {
  tela.partes.addEventListener('input', (evento) => {
    const target = alvoDoEvento(evento);
    if (target.dataset.posicao === undefined) return;
    alterarPedido(
      Pedido.alterarMedida(pedido, Number(target.dataset.parte), Number(target.dataset.posicao), target.value),
    );
  });
  tela.partes.addEventListener('click', (evento) => {
    const target = alvoDoEvento(evento);
    const elemento = /** @type {HTMLElement|null} */ (target.closest('[data-acao]'));
    if (!elemento) return;
    const { acao = '', forma, parte } = elemento.dataset;
    const indice = Number(parte);
    /** @type {Record<string, () => void>} */
    const acoes = {
      'trocar-forma': () => forma && substituirPedido(Pedido.trocarForma(pedido, indice, forma)),
      'remover-parte': () => substituirPedido(Pedido.removerParte(pedido, indice)),
      'selecionar-parte': () => {
        if (pedido.parteAtiva !== indice) alterarPedido(Pedido.selecionarParte(pedido, indice));
      },
    };
    acoes[acao]?.();
  });
  tela.adicionarParte.addEventListener('click', () => {
    substituirPedido(Pedido.adicionarParte(pedido));
    document.getElementById(`medida-${pedido.parteAtiva}-0`)?.focus();
  });
}

function registrarEventosDosServicos() {
  tela.servicos.addEventListener('change', (evento) => {
    const target = alvoDoEvento(evento);
    if (!target.dataset.servico) return;
    pedido = Pedido.alternarServico(pedido, target.dataset.servico, target.checked);
    desenharServicos();
    atualizarResultado();
  });
  tela.servicos.addEventListener('click', (evento) => {
    const botao = /** @type {HTMLElement|null} */ (alvoDoEvento(evento).closest('[data-ajustar-quantidade]'));
    if (!botao?.dataset.ajustarQuantidade) return;
    pedido = Pedido.somarQuantidade(pedido, botao.dataset.ajustarQuantidade, Number(botao.dataset.diferenca));
    desenharServicos();
    atualizarResultado();
  });
  tela.servicos.addEventListener('input', (evento) => {
    const target = alvoDoEvento(evento);
    if (!target.dataset.quantidade) return;
    alterarPedido(Pedido.alterarQuantidade(pedido, target.dataset.quantidade, target.value));
  });
  tela.dificuldades.addEventListener('change', (evento) => {
    const target = alvoDoEvento(evento);
    alterarPedido(Pedido.alterarCampos(pedido, { dificuldade: target.value }));
  });
}

function registrarEventosDasAcoes() {
  tela.copiar.addEventListener('click', copiarOrcamento);
  tela.whatsapp.addEventListener('click', () => salvarOrcamento({ silencioso: true }));
  tela.salvar.addEventListener('click', () => salvarOrcamento());
  tela.novo.addEventListener('click', comecarNovoOrcamento);
}

function registrarEventosDoHistorico() {
  tela.busca.addEventListener('input', desenharHistorico);
  tela.listaHistorico.addEventListener('click', (evento) => {
    const target = alvoDoEvento(evento);
    const { acao, id } = target.dataset;
    if (acao === 'abrir') abrirDoHistorico(id);
    if (acao === 'apagar') apagarDoHistorico(id);
  });
}

function registrarEventosDasConfiguracoes() {
  for (const chave of /** @type {const} */ (['telefone', 'pix'])) {
    tela[chave].addEventListener('input', () => {
      config.contato[chave] = tela[chave].value.trim();
      salvarConfig();
      atualizarResultado();
    });
  }
  tela.tabelaPrecos.addEventListener('input', (evento) => {
    const target = alvoDoEvento(evento);
    const { nomeDoServico, precoDoServico } = target.dataset;
    if (nomeDoServico !== undefined) config.servicos[Number(nomeDoServico)].nome = target.value;
    if (precoDoServico !== undefined) config.servicos[Number(precoDoServico)].preco = paraNumeroPositivo(target.value);
    aoMudarConfig();
  });
  tela.valorMinimo.addEventListener('input', () => {
    config.valorMinimo = paraNumeroPositivo(tela.valorMinimo.value);
    aoMudarConfig();
  });
  tela.fatores.forEach((campo) => {
    campo.addEventListener('input', () => {
      const { fator } = campo.dataset;
      if (!fator) return;
      config.fatores[fator] = Math.max(1, paraNumeroPositivo(campo.value));
      aoMudarConfig();
    });
  });
  tela.restaurarPrecos.addEventListener('click', () => {
    config = { ...criarConfigPadrao(), contato: config.contato };
    desenharConfiguracoes();
    aoMudarConfig();
  });
}

// ---------- Início ----------

desenharFormulario();
desenharConfiguracoes();
atualizarResultado();
desenharHistorico();
registrarEventos();
iniciarLogin();
registrarServiceWorker();
