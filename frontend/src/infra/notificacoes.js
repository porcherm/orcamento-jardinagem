/**
 * Notificações do navegador para os lembretes da agenda. Só funciona com permissão da pessoa, que é
 * pedida apenas quando ela liga os lembretes. No Android a notificação sai pelo service worker.
 */

/** @returns {boolean} se este aparelho/navegador sabe mostrar notificações */
export const suportaNotificacoes = () => 'Notification' in globalThis && 'serviceWorker' in navigator;

/** @returns {'granted'|'denied'|'default'|'unsupported'} */
export const permissaoDasNotificacoes = () => (suportaNotificacoes() ? Notification.permission : 'unsupported');

/** Abre o pedido de permissão do navegador (só chamar depois de um toque da pessoa). */
export async function pedirPermissao() {
  if (!suportaNotificacoes()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

/**
 * @param {{titulo: string, corpo: string, chave: string}} lembrete
 * @returns {Promise<boolean>} se a notificação foi enviada ao sistema
 */
export async function mostrarNotificacao({ titulo, corpo, chave }) {
  if (permissaoDasNotificacoes() !== 'granted') return false;
  try {
    const registro = await navigator.serviceWorker.ready;
    await registro.showNotification(titulo, {
      body: corpo,
      tag: chave,
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
    });
    return true;
  } catch {
    return false;
  }
}
