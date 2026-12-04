/**
 * Service worker: guarda o app no aparelho para abrir sem internet.
 *
 * VERSAO_DO_CACHE é trocada automaticamente na publicação (scripts/gerar-site.js
 * usa o hash do commit), então os celulares sempre pegam a versão nova.
 * Ao criar um arquivo novo em src/, css/ ou icons/, adicione-o em ARQUIVOS
 * (o teste tests/service-worker.test.js avisa se esquecer). Essa lista também
 * define o que é publicado no GitHub Pages.
 */
const VERSAO_DO_CACHE = 'orcamento-dev';

const ARQUIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/estilos.css',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './src/main.js',
  './src/app/navegacao.js',
  './src/app/pedido.js',
  './src/domain/formas.js',
  './src/domain/historico.js',
  './src/domain/mensagem.js',
  './src/domain/orcamento.js',
  './src/domain/precos.js',
  './src/infra/armazenamento.js',
  './src/infra/service-worker.js',
  './src/shared/formatacao.js',
  './src/shared/numeros.js',
  './src/ui/aviso.js',
  './src/ui/componentes.js',
  './src/ui/desenho-terreno.js',
  './src/ui/html.js',
  './src/ui/navegacao.js',
  './src/ui/tela.js',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(VERSAO_DO_CACHE)
      .then((cache) => cache.addAll(ARQUIVOS))
      .then(() => self.skipWaiting()),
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
 * Página principal: rede primeiro (pega atualizações), cache se estiver offline.
 * Demais arquivos (scripts, estilos, fontes): cache primeiro.
 */
self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  if (request.method !== 'GET') return;

  if (request.mode === 'navigate') {
    evento.respondWith(
      fetch(request)
        .then((resposta) => guardarNoCache('./index.html', resposta))
        .catch(() => caches.match('./index.html')),
    );
    return;
  }

  evento.respondWith(
    caches
      .match(request)
      .then((emCache) => emCache || fetch(request).then((resposta) => guardarNoCache(request, resposta))),
  );
});

function guardarNoCache(chave, resposta) {
  if (resposta.ok || resposta.type === 'opaque') {
    const copia = resposta.clone();
    caches.open(VERSAO_DO_CACHE).then((cache) => cache.put(chave, copia));
  }
  return resposta;
}
