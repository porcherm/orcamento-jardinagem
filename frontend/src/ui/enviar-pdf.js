/**
 * Botão "Enviar PDF": no celular abre o compartilhar do sistema (é só escolher o WhatsApp);
 * onde não dá para compartilhar arquivo, baixa o PDF para anexar na conversa.
 * Um link do WhatsApp (wa.me) não consegue levar anexo, por isso é assim.
 */
import { carregarJsPdf, gerarPdf } from './pdf.js';

function carregarLogo() {
  const logo = new Image();
  logo.src = 'icons/icon-192.png';
  return logo.decode().then(
    () => logo,
    () => null, // sem o logo o PDF sai assim mesmo
  );
}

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
async function entregar(arquivo) {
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

/**
 * @param {HTMLElement} botao
 * @param {{
 *   obterDocumento: () => import('../domain/documento.js').DocumentoDoOrcamento|null,
 *   aoEnviar: () => void,
 *   aviso: {mostrar: (texto: string) => void},
 * }} opcoes
 */
export function ligarEnvioDePdf(botao, { obterDocumento, aoEnviar, aviso }) {
  let gerando = false;

  // Baixa o gerador quando o botão aparece: o compartilhar só funciona logo depois do toque.
  new IntersectionObserver((entradas, observador) => {
    if (!entradas.some((entrada) => entrada.isIntersecting)) return;
    observador.disconnect();
    carregarJsPdf().catch(() => {});
  }).observe(botao);

  botao.addEventListener('click', async () => {
    if (gerando) return;
    const documento = obterDocumento();
    if (!documento) return aviso.mostrar('Preencha medidas e serviço antes de enviar.');
    gerando = true;
    try {
      const [JsPdf, logo] = await Promise.all([carregarJsPdf(), carregarLogo()]);
      const arquivo = new File([gerarPdf(JsPdf, documento, logo)], documento.nomeDoArquivo, {
        type: 'application/pdf',
      });
      const destino = await entregar(arquivo);
      if (destino === 'cancelado') return;
      aoEnviar();
      if (destino === 'baixado') aviso.mostrar('PDF baixado! É só anexar na conversa do WhatsApp.');
    } catch {
      aviso.mostrar('Não consegui gerar o PDF. Confira a internet e tente de novo.');
    } finally {
      gerando = false;
    }
  });
}
