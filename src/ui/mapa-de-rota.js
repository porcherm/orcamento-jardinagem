/**
 * Mapa do passo Extras: a pessoa digita o local de partida e o de chegada,
 * o app traça a rota, mede os km e preenche o deslocamento (km × preço por km).
 * O mapa (Leaflet + OpenStreetMap) só é baixado quando o passo aparece na tela.
 */
import { PRECO_POR_KM, metrosParaKm, valorDoDeslocamento } from '../domain/deslocamento.js';
import { acharEndereco, calcularRota } from '../infra/rota.js';
import { formatarMoeda, formatarNumero } from '../shared/formatacao.js';
import { buscarPorId } from './tela.js';
import { ligarInterruptor } from './interruptor.js';
import { numeroParaCampo, paraNumeroPositivo } from '../shared/numeros.js';

const LEAFLET = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet';
const INTEGRIDADE = {
  css: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=',
  js: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=',
};
/** Centro do Brasil, só até a primeira rota. */
const VISTA_INICIAL = { centro: [-15.8, -47.9], zoom: 4 };

/** @type {Promise<any>|null} */
let leafletPronto = null;

function carregarLeaflet() {
  leafletPronto ??= new Promise((resolver, rejeitar) => {
    const estilo = Object.assign(document.createElement('link'), {
      rel: 'stylesheet',
      href: `${LEAFLET}.css`,
      integrity: INTEGRIDADE.css,
      crossOrigin: '',
    });
    const script = Object.assign(document.createElement('script'), {
      src: `${LEAFLET}.js`,
      integrity: INTEGRIDADE.js,
      crossOrigin: '',
    });
    script.onload = () => resolver(/** @type {any} */ (window).L);
    script.onerror = () => {
      leafletPronto = null; // tenta de novo na próxima vez
      rejeitar(new Error('Mapa indisponível'));
    };
    document.head.append(estilo, script);
  });
  return leafletPronto;
}

/** Acha os dois endereços e mede a rota; `erro` traz o texto para a pessoa quando algo falha. */
async function medirRota(partida, chegada) {
  const [pontoA, pontoB] = await Promise.all([acharEndereco(partida), acharEndereco(chegada)]);
  if (!pontoA || !pontoB) {
    const qual = pontoA ? 'o local de chegada' : 'o local de partida';
    return { erro: `Não achei ${qual}. Tente com rua, número e cidade.` };
  }
  const rota = await calcularRota(pontoA, pontoB);
  if (!rota) return { erro: 'Não existe caminho de carro entre esses dois locais.' };
  return { pontoA, pontoB, rota };
}

/** O mapa em si (Leaflet): baixa a biblioteca ao iniciar e desenha/apaga a rota. */
function criarCamadaDoMapa(elemento) {
  /** @type {any} */
  let mapa = null;
  /** @type {any[]} */
  let camadas = [];

  const limpar = () => {
    camadas.forEach((camada) => camada.remove());
    camadas = [];
  };

  return {
    limpar,
    async iniciar() {
      const L = await carregarLeaflet();
      mapa = L.map(elemento).setView(VISTA_INICIAL.centro, VISTA_INICIAL.zoom);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(mapa);
    },
    desenharRota({ pontoA, pontoB, rota }) {
      if (!mapa) return;
      const L = /** @type {any} */ (window).L;
      limpar();
      const trajeto = L.polyline(rota.linha, { color: '#1f4d2b', weight: 5 });
      camadas = [
        trajeto,
        L.marker([pontoA.lat, pontoA.lon]).bindTooltip('Partida'),
        L.marker([pontoB.lat, pontoB.lon]).bindTooltip('Chegada'),
      ];
      camadas.forEach((camada) => camada.addTo(mapa));
      mapa.invalidateSize();
      mapa.fitBounds(trajeto.getBounds(), { padding: [24, 24] });
    },
  };
}

/** @param {unknown} kmSalvo */
function descreverResultado(kmSalvo) {
  const km = paraNumeroPositivo(kmSalvo);
  if (!km) return `Cada km custa ${formatarMoeda(PRECO_POR_KM)}.`;
  return `${formatarNumero(km)} km × ${formatarMoeda(PRECO_POR_KM)} = ${formatarMoeda(valorDoDeslocamento(km))}`;
}

/** Baixa o mapa só quando a pessoa chega ao passo (o elemento só ganha tamanho então). */
function aoFicarVisivel(elemento, aoVisivel) {
  new IntersectionObserver((entradas, observador) => {
    if (!entradas.some((entrada) => entrada.isIntersecting)) return;
    observador.disconnect();
    aoVisivel();
  }).observe(elemento);
}
/**
 * @param {import('./tela.js').Tela} tela
 * @param {{
 *   obterPedido: () => import('../app/pedido.js').PedidoNaTela,
 *   aoMudarPedido: (mudancas: Partial<import('../app/pedido.js').PedidoNaTela>) => void,
 * }} opcoes
 */
export function criarMapaDeRota(tela, { obterPedido, aoMudarPedido }) {
  const [partida, chegada] = /** @type {HTMLInputElement[]} */ ([buscarPorId('partida'), buscarPorId('chegada')]);
  const botao = /** @type {HTMLButtonElement} */ (buscarPorId('calcular-rota'));
  const resultado = buscarPorId('resultado-rota');
  const elementoDoMapa = buscarPorId('mapa-rota');
  const mapa = criarCamadaDoMapa(elementoDoMapa);
  const interruptor = ligarInterruptor(buscarPorId('usar-rota'), buscarPorId('rota-campos'), (usarRota) =>
    aoMudarPedido({ usarRota }),
  );
  let calculando = false;

  const escrever = (texto) => {
    resultado.textContent = texto;
  };
  async function calcular() {
    const de = partida.value.trim();
    const para = chegada.value.trim();
    if (calculando) return;
    if (!de || !para) return escrever('Preencha o local de partida e o de chegada.');
    calculando = true;
    botao.disabled = true;
    escrever('Calculando…');
    try {
      const medida = await medirRota(de, para);
      if ('erro' in medida) return escrever(medida.erro);
      const km = metrosParaKm(medida.rota.metros);
      const deslocamento = numeroParaCampo(valorDoDeslocamento(km));
      tela.deslocamento.value = deslocamento;
      mapa.desenharRota(medida);
      escrever(descreverResultado(km));
      aoMudarPedido({ partida: de, chegada: para, km, deslocamento });
    } catch {
      escrever('Sem conexão com o mapa agora. Tente de novo ou digite o valor abaixo.');
    } finally {
      calculando = false;
      botao.disabled = false;
    }
  }

  aoFicarVisivel(elementoDoMapa, () =>
    mapa.iniciar().catch(() => escrever('Não consegui carregar o mapa. Digite o valor do deslocamento abaixo.')),
  );

  botao.addEventListener('click', calcular);
  for (const entrada of [partida, chegada]) {
    entrada.addEventListener('input', () => aoMudarPedido({ partida: partida.value, chegada: chegada.value }));
    entrada.addEventListener('keydown', (evento) => {
      if (evento.key !== 'Enter') return;
      evento.preventDefault();
      calcular();
    });
  }

  return {
    /** Mostra de novo os textos e o resultado do pedido atual (ao abrir outro orçamento). */
    desenhar() {
      const pedido = obterPedido();
      mapa.limpar();
      interruptor.definir(pedido.usarRota);
      partida.value = pedido.partida;
      chegada.value = pedido.chegada;
      escrever(descreverResultado(pedido.km));
    },
  };
}
