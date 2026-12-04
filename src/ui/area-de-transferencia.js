/**
 * Copia um texto. Devolve false quando o navegador não deixa (página sem https, permissão negada…),
 * para quem chamou mostrar o texto e pedir para copiar na mão.
 * @param {string} texto
 * @returns {Promise<boolean>}
 */
export async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}
