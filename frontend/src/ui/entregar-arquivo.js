/**
 * Entrega um arquivo gerado no app: no celular abre o compartilhar do sistema; onde não dá para
 * compartilhar arquivo, baixa para a pessoa anexar ou abrir depois.
 */

/** @param {File} arquivo */
function baixar(arquivo) {
  const url = URL.createObjectURL(arquivo);
  const link = Object.assign(document.createElement('a'), { href: url, download: arquivo.name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * @param {File} arquivo
 * @returns {Promise<'compartilhado'|'cancelado'|'baixado'>}
 */
export async function entregar(arquivo) {
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: arquivo.name });
      return 'compartilhado';
    } catch (erro) {
      if (erro instanceof Error && erro.name === 'AbortError') return 'cancelado';
    }
  }
  baixar(arquivo);
  return 'baixado';
}
