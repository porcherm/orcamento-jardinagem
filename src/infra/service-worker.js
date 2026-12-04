/** Registra o sw.js, que deixa o app abrir sem internet. */
export function registrarServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js').catch(() => {
    // Sem service worker o app funciona normalmente, só não fica offline.
  });
}
