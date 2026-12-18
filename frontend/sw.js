/**
 * Service worker: guarda o app no aparelho para abrir sem internet.
 *
 * VERSAO_DO_CACHE é trocada automaticamente na publicação (scripts/gerar-site.js
 * usa o hash do commit), então os celulares sempre pegam a versão nova.
 * Ao criar um arquivo novo em src/, css/, icons/ ou img/, adicione-o em ARQUIVOS
 * (o teste tests/service-worker.test.js avisa se esquecer). Essa lista também
 * define o que é publicado no GitHub Pages.
 */
const VERSAO_DO_CACHE = 'orcamento-dev';

const ARQUIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/estilos.css',
  './icons/apple-touch-icon.png',
  './icons/favicon.ico',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/logo.svg',
  './icons/simbolo-claro.svg',
  './icons/simbolo-verde.svg',
  './img/catalogo/adubo-organico.jpg',
  './img/catalogo/agapanto.jpg',
  './img/catalogo/amor-perfeito.jpg',
  './img/catalogo/aspidistra.jpg',
  './img/catalogo/asplenio.jpg',
  './img/catalogo/azaleia.jpg',
  './img/catalogo/bacopa-amarela.jpg',
  './img/catalogo/begonia.jpg',
  './img/catalogo/brita-branca.jpg',
  './img/catalogo/brita-rosa.jpg',
  './img/catalogo/buxinho.jpg',
  './img/catalogo/camelia.jpg',
  './img/catalogo/casca-de-pinus.jpg',
  './img/catalogo/clivia.jpg',
  './img/catalogo/clusia.jpg',
  './img/catalogo/gazania.jpg',
  './img/catalogo/geranio.jpg',
  './img/catalogo/grama-amendoim.jpg',
  './img/catalogo/grama-batatais.jpg',
  './img/catalogo/grama-bermuda.jpg',
  './img/catalogo/grama-coreana.jpg',
  './img/catalogo/grama-esmeralda.jpg',
  './img/catalogo/grama-preta.jpg',
  './img/catalogo/grama-santo-agostinho.jpg',
  './img/catalogo/grama-sao-carlos.jpg',
  './img/catalogo/hibisco.jpg',
  './img/catalogo/hortensia.jpg',
  './img/catalogo/humus-de-minhoca.jpg',
  './img/catalogo/lanterninha.jpg',
  './img/catalogo/limitador-de-grama.jpg',
  './img/catalogo/lirio-dos-ventos.jpg',
  './img/catalogo/manta-bidim.jpg',
  './img/catalogo/liriope.jpg',
  './img/catalogo/margarida-do-campo.jpg',
  './img/catalogo/moreia.jpg',
  './img/catalogo/pedras-decorativas.jpg',
  './img/catalogo/pisante.jpg',
  './img/catalogo/petunia.jpg',
  './img/catalogo/primavera.jpg',
  './img/catalogo/roseira.jpg',
  './img/catalogo/seixos-naturais.jpg',
  './img/catalogo/substrato.jpg',
  './img/catalogo/tagetes.jpg',
  './img/catalogo/terra-vegetal.jpg',
  './img/catalogo/trapoeraba-roxa.jpg',
  './img/catalogo/verbena.jpg',
  './img/catalogo/verbena-vermelha.jpg',
  './img/catalogo/zinia.jpg',
  './img/login.jpg',
  './src/inicio.js',
  './src/main.js',
  './src/app/envio.js',
  './src/app/navegacao.js',
  './src/app/pedido.js',
  './src/app/sincronizador.js',
  './src/app/acoes.js',
  './src/app/dados-da-agenda.js',
  './src/domain/agenda-datas.js',
  './src/domain/agenda-exportar.js',
  './src/domain/agenda.js',
  './src/domain/catalogo.js',
  './src/domain/deslocamento.js',
  './src/domain/documento.js',
  './src/domain/formas.js',
  './src/domain/historico.js',
  './src/domain/lembretes.js',
  './src/domain/link-do-cliente.js',
  './src/domain/lucro.js',
  './src/domain/mensagem.js',
  './src/domain/orcamento.js',
  './src/domain/precos.js',
  './src/domain/resumo.js',
  './src/domain/sincronia.js',
  './src/domain/status.js',
  './src/infra/armazenamento.js',
  './src/infra/conta.js',
  './src/infra/firebase.js',
  './src/infra/notificacoes.js',
  './src/infra/nuvem.js',
  './src/infra/rota.js',
  './src/infra/service-worker.js',
  './src/shared/formatacao.js',
  './src/shared/numeros.js',
  './src/ui/aba-agenda.js',
  './src/ui/aba-conta.js',
  './src/ui/aba-precos.js',
  './src/ui/aba-rendimentos.js',
  './src/ui/aba-salvos.js',
  './src/ui/agenda-acoes.js',
  './src/ui/agenda-formulario.js',
  './src/ui/animar-numero.js',
  './src/ui/area-de-transferencia.js',
  './src/ui/aviso.js',
  './src/ui/componentes-agenda-formulario.js',
  './src/ui/componentes-agenda.js',
  './src/ui/componentes-catalogo.js',
  './src/ui/componentes-cliente.js',
  './src/ui/componentes-rendimentos.js',
  './src/ui/componentes-salvos.js',
  './src/ui/componentes.js',
  './src/ui/desenho-terreno.js',
  './src/ui/entregar-arquivo.js',
  './src/ui/enviar-pdf.js',
  './src/ui/eventos-do-terreno.js',
  './src/ui/fotos-do-catalogo.js',
  './src/ui/html.js',
  './src/ui/interruptor.js',
  './src/ui/lembretes.js',
  './src/ui/ligar-nuvem.js',
  './src/ui/login.js',
  './src/ui/mapa-de-rota.js',
  './src/ui/montar-agenda.js',
  './src/ui/mudar-status.js',
  './src/ui/navegacao.js',
  './src/ui/passo-plantas.js',
  './src/ui/pdf.js',
  './src/ui/tela.js',
  './src/ui/tema.js',
  './src/ui/total-do-rodape.js',
  './src/ui/transicoes.js',
  './src/ui/visao-do-cliente.js',
  './src/ui/visoes-da-agenda.js',
];

/**
 * Bibliotecas de fora, para o app continuar funcionando sem internet: login e banco
 * (mesma versão de src/infra/firebase.js) e o gerador de PDF (mesma versão de src/ui/pdf.js).
 */
const ARQUIVOS_DE_FORA = [
  'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js',
  'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js',
  'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(VERSAO_DO_CACHE)
      // cache: 'reload' busca direto no servidor: sem isso o navegador pode
      // reaproveitar um estilos.css antigo do cache HTTP e misturar versões.
      .then(async (cache) => {
        await cache.addAll(ARQUIVOS.map((arquivo) => new Request(arquivo, { cache: 'reload' })));
        // Separado: se o servidor de fora falhar, o resto do app ainda é instalado.
        await cache.addAll(ARQUIVOS_DE_FORA).catch(() => {});
      })
      .then(() => self.skipWaiting()),
  );
});

/** Tocar num lembrete da agenda abre o app (ou volta para ele, se já estiver aberto). */
self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  evento.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((janelas) => (janelas.length ? janelas[0].focus() : self.clients.openWindow('./'))),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((chaves) =>
        Promise.all(chaves.filter((chave) => chave !== VERSAO_DO_CACHE).map((chave) => caches.delete(chave))),
      )
      .then(() => self.clients.claim()),
  );
});

/**
 * Arquivos do app (página, scripts, estilos, ícones): rede primeiro, cache se estiver offline.
 * Assim a página e o CSS/JS vêm sempre da mesma versão quando há internet;
 * com cache primeiro, logo depois de uma publicação o HTML novo chegava com o CSS antigo.
 * Arquivos fixos de fora (fontes, biblioteca da Firebase e gerador de PDF): cache primeiro, porque não mudam.
 * O resto passa direto, sem guardar: o login (/__/ e as chamadas à Google) precisa vir sempre da rede.
 */
self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const doProprioApp = url.origin === self.location.origin;
  if (doProprioApp ? url.pathname.startsWith('/__/') : !ehArquivoFixoDeFora(url)) return;
  evento.respondWith(doProprioApp ? redePrimeiro(request) : cachePrimeiro(request));
});

function ehArquivoFixoDeFora({ hostname, pathname }) {
  if (hostname === 'fonts.googleapis.com' || hostname === 'fonts.gstatic.com') return true;
  if (hostname === 'cdn.jsdelivr.net') return pathname.startsWith('/npm/jspdf@');
  return hostname === 'www.gstatic.com' && pathname.startsWith('/firebasejs/');
}

function redePrimeiro(request) {
  const chave = request.mode === 'navigate' ? './index.html' : request;
  return fetch(request, { cache: 'no-cache' })
    .then((resposta) => guardarNoCache(chave, resposta))
    .catch(() => caches.match(chave).then((emCache) => emCache || Response.error()));
}

function cachePrimeiro(request) {
  return caches
    .match(request)
    .then((emCache) => emCache || fetch(request).then((resposta) => guardarNoCache(request, resposta)));
}

function guardarNoCache(chave, resposta) {
  if (resposta.ok || resposta.type === 'opaque') {
    const copia = resposta.clone();
    caches.open(VERSAO_DO_CACHE).then((cache) => cache.put(chave, copia));
  }
  return resposta;
}
