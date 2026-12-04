const ENTIDADES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/**
 * Escapa texto antes de colocá-lo dentro de HTML.
 * Obrigatório para tudo que o usuário digita (nome de cliente, nome de serviço...).
 *
 * @param {unknown} texto
 * @returns {string}
 */
export function escaparHtml(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (caractere) => ENTIDADES[caractere]);
}
