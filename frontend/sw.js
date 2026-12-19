/**
 * Service worker: guarda o app no aparelho para abrir sem internet.
 *
 * VERSAO_DO_CACHE é trocada automaticamente na publicação (scripts/gerar-site.js
 * usa o hash do commit), então os celulares sempre pegam a versão nova.
 * ARQUIVOS (o que fica offline e o que é publicado) não é escrita à mão: scripts/arquivos-do-app.js
 * lista as pastas do app na publicação (scripts/gerar-site.js) e no servidor local (scripts/servidor.js).
 */
const VERSAO_DO_CACHE = 'orcamento-dev';

/** Preenchida na publicação (e pelo servidor local) com tudo o que há em css/, icons/, img/ e src/. */
const ARQUIVOS = [];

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
