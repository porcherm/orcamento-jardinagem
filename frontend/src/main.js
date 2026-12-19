/**
 * Ponto de entrada: liga a tela às regras de negócio.
 * Aqui só existe "quando acontecer X na tela, atualize o estado e redesenhe".
 * Nenhuma regra de cálculo deve morar neste arquivo, e o estado em si mora em app/estado.js.
 */
import * as Pedido from './app/pedido.js';
import { comId, configDoPedido, criarEstado, recalcular } from './app/estado.js';
import { normalizarNavegacao } from './app/navegacao.js';
import { CHAVES, criarArmazenamento } from './infra/armazenamento.js';
import { calcularAreaDaParte } from './domain/formas.js';
import { formatarMoeda, formatarNumero } from './shared/formatacao.js';
import { criarMapaDeRota } from './ui/mapa-de-rota.js';
import * as Componentes from './ui/componentes.js';
import { gerarSvgDoTerreno } from './ui/desenho-terreno.js';
import { criarAviso } from './ui/aviso.js';
import { elementosEm, obterElementosDaTela } from './ui/tela.js';
import { criarNavegacaoDaTela } from './ui/navegacao.js';
import { registrarServiceWorker } from './infra/service-worker.js';
import { criarAvisoDeFalha, ligarNuvem } from './ui/ligar-nuvem.js';
import { criarSincronizador } from './app/sincronizador.js';
import { ehCristiano, prefixoDaConta } from './infra/conta.js';
import { criarAbaSalvos } from './ui/aba-salvos.js';
import { registrarEventosDoTerreno } from './ui/eventos-do-terreno.js';
import { criarAbaRendimentos } from './ui/aba-rendimentos.js';
import { criarMudancaDeStatus } from './ui/mudar-status.js';
import { criarAbaPrecos } from './ui/aba-precos.js';
import { criarAbaConta } from './ui/aba-conta.js';
import { criarPassoPlantas } from './ui/passo-plantas.js';
import { copiarChavePix } from './ui/area-de-transferencia.js';
import { criarTotalDoRodape } from './ui/total-do-rodape.js';
import { ligarEnvioDePdf } from './ui/enviar-pdf.js';
import { criarAlternadorDeTema } from './ui/tema.js';
import { criarAcoes } from './app/acoes.js';
import { prepararEnvio } from './app/envio.js';
import { montarAgenda } from './ui/montar-agenda.js';

const tela = obterElementosDaTela();

/** Campos de texto que vão direto para o pedido, com o mesmo nome. */
const CAMPOS_DIGITADOS = /** @type {const} */ (['cliente', 'endereco', 'deslocamento', 'descarte', 'frete']);

const armazenamento = criarArmazenamento(undefined, prefixoDaConta());
const aviso = criarAviso(tela.aviso);
const totalDoRodape = criarTotalDoRodape(tela.barraValor, () => abaRendimentos.aoMostrar());

// Estado do tema claro (persistido no localStorage) - inicializado pelo módulo tema
const botaoTemaClaro = document.getElementById('tema-claro');
if (botaoTemaClaro) criarAlternadorDeTema(botaoTemaClaro);

/** Tudo o que muda durante o uso: preços, histórico, o pedido na tela e a conta dele. */
const estado = criarEstado(armazenamento);

const navegacao = criarNavegacaoDaTela(tela, {
  inicial: normalizarNavegacao(armazenamento.ler(CHAVES.NAVEGACAO, null)),
  aoMudar: (dados) => armazenamento.gravar(CHAVES.NAVEGACAO, dados),
  aoTrocarDeAba: totalDoRodape.aoTrocarDeAba,
});

const abaPrecos = criarAbaPrecos(tela, {
  obterConfig: () => estado.config,
  aoMudarPrecos: aoMudarConfig,
  mostrarCompra: ehCristiano,
});
const abaConta = criarAbaConta(tela, {
  obterContato: () => estado.config.contato,
  aoMudarContato: () => {
    salvarConfig();
    atualizarResultado();
  },
});

const sincronizador = criarSincronizador({
  armazenamento,
  obterHistorico: () => estado.historico,
  aplicarHistorico: trocarHistorico,
  obterCompromissos: () => agenda.obter(),
  aplicarCompromissos: (lista) => agenda.aplicar(lista),
  obterConfig: () => estado.config,
  aplicarConfig: (novaConfig) => {
    estado.config = novaConfig;
    armazenamento.gravar(CHAVES.CONFIGURACAO, estado.config);
    desenharConfiguracoes();
    redesenharPrecos();
  },
  aoFalhar: criarAvisoDeFalha(aviso),
});

const passoPlantas = criarPassoPlantas(tela, {
  obterCatalogo: () => configDoPedido(estado).catalogo,
  obterPedido: () => estado.pedido,
  obterAreaTotal: () => estado.resultado.areaTotal,
  aoMudarPedido: alterarPedido,
});
const mapaDeRota = criarMapaDeRota(tela, {
  obterPedido: () => estado.pedido,
  aoMudarPedido: (mudancas) => alterarPedido(Pedido.alterarCampos(estado.pedido, mudancas)),
});
const aoMudarStatus = criarMudancaDeStatus({ obterHistorico: () => estado.historico, gravarHistorico, aviso });
const agenda = montarAgenda(tela, {
  armazenamento,
  obterHistorico: () => estado.historico,
  gravarHistorico,
  aoMudar: (antes, depois) => sincronizador.compromissosMudaram(antes, depois),
  aoRedesenhar: () => abaSalvos.desenhar(),
  aviso,
});

const acoes = criarAcoes({
  obterPedido: () => estado.pedido,
  obterResultado: () => estado.resultado,
  obterConfig: () => estado.config,
  obterHistorico: () => estado.historico,
  gravarHistorico,
  substituirPedido,
  alterarPedido,
  irParaPasso: (passo) => navegacao.irParaPasso(passo),
  tela,
  aviso,
  armazenamento,
});

const abaSalvos = criarAbaSalvos(tela, {
  obterHistorico: () => estado.historico,
  obterIdAtual: () => estado.pedido.id,
  mostrarLucro: ehCristiano,
  obterAgendados: () => agenda.datasPorOrcamento(),
  aoAgendar: (id) => {
    agenda.agendarOrcamento(id);
    navegacao.irParaAba('agenda');
  },
  aoAbrir: (id) => acoes.abrirDoHistorico(id),
  aoApagar: (id) => acoes.apagarDoHistorico(id),
  aoMudarStatus,
});
const abaRendimentos = criarAbaRendimentos(tela, { obterHistorico: () => estado.historico, aoMudarStatus });

// ---------- Estado ----------

/** Troca o pedido inteiro (abrir do histórico, novo, desfazer) e redesenha tudo. */
function substituirPedido(novoPedido) {
  estado.pedido = comId(Pedido.normalizarPedido(novoPedido));
  desenharFormulario();
  atualizarResultado();
  desenharHistorico();
}

/** Mudança pequena: só recalcula, sem redesenhar campos (o cursor não pula). */
function alterarPedido(novoPedido) {
  estado.pedido = novoPedido;
  atualizarResultado();
}

function salvarConfig() {
  armazenamento.gravar(CHAVES.CONFIGURACAO, estado.config);
  sincronizador.configMudou();
}

/** Mudança feita pela pessoa: grava no aparelho e manda para a nuvem. */
function gravarHistorico(novoHistorico) {
  const anterior = estado.historico;
  trocarHistorico(novoHistorico);
  sincronizador.historicoMudou(anterior, novoHistorico);
}

function trocarHistorico(novoHistorico) {
  estado.historico = novoHistorico;
  armazenamento.gravar(CHAVES.HISTORICO, estado.historico);
  desenharHistorico();
}

// ---------- Desenho da tela ----------

function desenharFormulario() {
  for (const nome of CAMPOS_DIGITADOS) tela[nome].value = String(estado.pedido[nome]);
  mapaDeRota.desenhar();
  desenharPartes();
  desenharServicos();
  passoPlantas.desenhar();
  tela.dificuldades.innerHTML = Componentes.renderizarDificuldades(configDoPedido(estado), estado.pedido);
}

function desenharPartes() {
  tela.partes.innerHTML = Componentes.renderizarPartes(estado.pedido);
}

function desenharServicos() {
  tela.servicos.innerHTML = Componentes.renderizarServicos(configDoPedido(estado), estado.pedido);
}

function desenharConfiguracoes() {
  abaPrecos.desenhar();
  abaConta.desenhar();
}

function atualizarResultado() {
  const { pedido, historico } = estado;
  const resultado = recalcular(estado);

  tela.areaTotal.textContent = `${formatarNumero(resultado.areaTotal)} m²`;
  tela.total.textContent = formatarMoeda(resultado.total);
  tela.barraArea.textContent = `${formatarNumero(resultado.areaTotal)} m² · total`;
  totalDoRodape.mostrar(resultado.total);
  tela.avisoMinimo.style.display = resultado.valorMinimoAplicado ? 'inline-block' : 'none';
  tela.avisoPrecos.hidden = !pedido.precos;
  tela.detalhamento.innerHTML = Componentes.renderizarDetalhamento(resultado);
  elementosEm(tela.partes, '[data-area-da-parte]').forEach((elemento) => {
    const parte = pedido.partes[Number(elemento.dataset.areaDaParte)];
    elemento.textContent = parte ? `${formatarNumero(calcularAreaDaParte(parte))} m²` : '';
  });
  elementosEm(tela.partes, '.area').forEach((elemento) => {
    elemento.classList.toggle('on', Number(elemento.dataset.parte) === pedido.parteAtiva);
  });

  const envio = prepararEnvio({
    pedido,
    resultado,
    contato: estado.config.contato,
    base: `${window.location.origin}${window.location.pathname}`,
    criadoEm: historico.find((item) => item.id === pedido.id)?.criadoEm ?? Date.now(),
  });
  tela.mensagem.value = envio.mensagem;
  estado.documento = envio.documento;
  tela.copiarPix.hidden = !estado.config.contato.pix;
  passoPlantas.desenharEscolhidos(resultado);

  desenharTerreno();
  armazenamento.gravar(CHAVES.RASCUNHO, pedido);
}

function desenharTerreno() {
  const { pedido } = estado;
  const { clientWidth: largura, clientHeight: altura } = tela.desenho;
  if (!largura) return;
  const parte = pedido.partes[pedido.parteAtiva] ?? pedido.partes[0];
  const titulo = `Parte ${pedido.parteAtiva + 1} de ${pedido.partes.length}`;
  tela.desenho.innerHTML = gerarSvgDoTerreno(parte, { largura, altura, titulo });
}

function desenharHistorico() {
  abaSalvos.desenhar();
  abaRendimentos.desenhar();
}

// ---------- Config ----------

function aoMudarConfig() {
  salvarConfig();
  redesenharPrecos();
}

/** O que no orçamento depende da tabela de preços. */
function redesenharPrecos() {
  desenharServicos();
  passoPlantas.desenhar();
  tela.dificuldades.innerHTML = Componentes.renderizarDificuldades(configDoPedido(estado), estado.pedido);
  atualizarResultado();
}

/** Orçamento reaberto com os valores da época do envio: recalcula com a tabela de hoje, e dá para desfazer. */
function usarPrecosDeHoje() {
  const anterior = estado.pedido;
  const aplicar = (pedido) => {
    estado.pedido = pedido;
    redesenharPrecos();
  };
  aplicar(Pedido.usarPrecosDeHoje(anterior));
  aviso.mostrar(`Recalculado com os preços de hoje: ${formatarMoeda(estado.resultado.total)}. Salve para guardar.`, {
    aoDesfazer: () => aplicar(anterior),
  });
}

// ---------- Eventos ----------

function registrarEventos() {
  registrarEventosDoCliente();
  registrarEventosDoTerreno(tela, { obterPedido: () => estado.pedido, alterarPedido, substituirPedido });
  registrarEventosDosServicos();
  registrarEventosDasAcoes();
  new ResizeObserver(desenharTerreno).observe(tela.desenho);
}

function registrarEventosDoCliente() {
  for (const nome of CAMPOS_DIGITADOS) {
    tela[nome].addEventListener('input', () =>
      alterarPedido(Pedido.alterarCampos(estado.pedido, { [nome]: tela[nome].value })),
    );
  }
}

function registrarEventosDosServicos() {
  tela.servicos.addEventListener('change', (evento) => {
    const target = /** @type {HTMLInputElement} */ (evento.target);
    if (!target.dataset.servico) return;
    estado.pedido = Pedido.alternarServico(estado.pedido, target.dataset.servico, target.checked);
    desenharServicos();
    atualizarResultado();
  });
  tela.servicos.addEventListener('click', (evento) => {
    const botao = /** @type {HTMLElement|null} */ (
      /** @type {HTMLElement} */ (evento.target).closest('[data-ajustar-quantidade]')
    );
    if (!botao?.dataset.ajustarQuantidade) return;
    estado.pedido = Pedido.somarQuantidade(
      estado.pedido,
      botao.dataset.ajustarQuantidade,
      Number(botao.dataset.diferenca),
    );
    desenharServicos();
    atualizarResultado();
  });
  tela.servicos.addEventListener('input', (evento) => {
    const target = /** @type {HTMLInputElement} */ (evento.target);
    if (!target.dataset.quantidade) return;
    alterarPedido(Pedido.alterarQuantidade(estado.pedido, target.dataset.quantidade, target.value));
  });
  tela.dificuldades.addEventListener('change', (evento) => {
    const target = /** @type {HTMLInputElement} */ (evento.target);
    alterarPedido(Pedido.alterarCampos(estado.pedido, { dificuldade: target.value }));
  });
}

function registrarEventosDasAcoes() {
  tela.copiar.addEventListener('click', () => acoes.copiarOrcamento());
  ligarEnvioDePdf(tela.enviarPdf, {
    obterDocumento: () => (estado.resultado.total > 0 ? estado.documento : null),
    aoEnviar: () => acoes.salvarOrcamento({ silencioso: true, enviado: true }),
    aviso,
  });
  tela.copiarPix.addEventListener('click', () => copiarChavePix(estado.config.contato.pix, aviso));
  tela.salvar.addEventListener('click', () => acoes.salvarOrcamento());
  tela.novo.addEventListener('click', () => acoes.comecarNovoOrcamento());
  tela.usarPrecosDeHoje.addEventListener('click', usarPrecosDeHoje);
}

// ---------- Início ----------

desenharFormulario();
desenharConfiguracoes();
atualizarResultado();
desenharHistorico();
agenda.desenhar();
registrarEventos();
ligarNuvem(sincronizador, aviso, () => [abaPrecos, abaSalvos, agenda].forEach((aba) => aba.desenhar()));
registrarServiceWorker();
// Avisa (testes e quem mais precisar) que o app terminou de montar a tela.
document.documentElement.dataset.pronto = 'app';
