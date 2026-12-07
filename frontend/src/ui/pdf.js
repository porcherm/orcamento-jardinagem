/**
 * Desenha o PDF do orçamento (A4) com o jsPDF, baixado só quando precisa.
 * Medidas em milímetros.
 */

/** @typedef {import('../domain/documento.js').DocumentoDoOrcamento} DocumentoDoOrcamento */

/** Mesma versão da lista ARQUIVOS_DE_FORA do sw.js. */
const JSPDF = 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js';
const INTEGRIDADE = 'sha384-qovJwSBbRDPP5cEjCp8S0UP66wrvnjaa60XMOGzTNanrThcrGfXfnZkvgY8N1KT3';

const PAGINA = { largura: 210, altura: 297, margem: 20 };
const DIREITA = PAGINA.largura - PAGINA.margem;
const LARGURA_UTIL = DIREITA - PAGINA.margem;
const FIM_DA_PAGINA = PAGINA.altura - PAGINA.margem;
const VERDE = [31, 77, 43];
const CINZA = [100, 100, 100];
const PRETO = [30, 30, 30];

/** @type {Promise<any>|null} */
let bibliotecaPronta = null;

export function carregarJsPdf() {
  bibliotecaPronta ??= new Promise((resolver, rejeitar) => {
    const script = Object.assign(document.createElement('script'), {
      src: JSPDF,
      integrity: INTEGRIDADE,
      crossOrigin: 'anonymous',
    });
    script.onload = () => resolver(/** @type {any} */ (window).jspdf.jsPDF);
    script.onerror = () => {
      bibliotecaPronta = null; // tenta de novo na próxima vez
      script.remove();
      rejeitar(new Error('Gerador de PDF indisponível'));
    };
    document.head.append(script);
  });
  return bibliotecaPronta;
}

/** Escreve com estilo e devolve a altura usada. */
function escrever(
  pdf,
  texto,
  [x, y],
  { tamanho = 11, negrito = false, cor = PRETO, alinhar = 'left', largura = 0 } = {},
) {
  pdf.setFont('helvetica', negrito ? 'bold' : 'normal');
  pdf.setFontSize(tamanho);
  pdf.setTextColor(...cor);
  const linhas = largura ? pdf.splitTextToSize(texto, largura) : [texto];
  pdf.text(linhas, x, y, { align: alinhar });
  return linhas.length * tamanho * 0.45;
}

function linhaHorizontal(pdf, y, cor = [210, 210, 210], espessura = 0.3) {
  pdf.setDrawColor(...cor);
  pdf.setLineWidth(espessura);
  pdf.line(PAGINA.margem, y, DIREITA, y);
}

/** Começa outra página quando não cabe mais; devolve o y onde continuar. */
function garantirEspaco(pdf, y, altura) {
  if (y + altura <= FIM_DA_PAGINA) return y;
  pdf.addPage();
  return PAGINA.margem;
}

/** @param {DocumentoDoOrcamento} documento */
function cabecalho(pdf, documento, logo) {
  const x = logo ? PAGINA.margem + 20 : PAGINA.margem;
  if (logo) pdf.addImage(logo, 'PNG', PAGINA.margem, 15, 16, 16);
  escrever(pdf, documento.negocio, [x, 25], { tamanho: 16, negrito: true, cor: VERDE });
  const direita = { alinhar: 'right' };
  escrever(pdf, documento.titulo.toUpperCase(), [DIREITA, 21], { ...direita, tamanho: 18, negrito: true });
  escrever(pdf, `Nº ${documento.codigo}`, [DIREITA, 27], { ...direita, tamanho: 10, cor: CINZA });
  escrever(pdf, documento.data, [DIREITA, 32], { ...direita, tamanho: 10, cor: CINZA });
  linhaHorizontal(pdf, 38, VERDE, 0.8);
  return 48;
}

function dadosDoCliente(pdf, documento, y) {
  let atual = y;
  for (const { rotulo, valor } of documento.dados) {
    escrever(pdf, `${rotulo}:`, [PAGINA.margem, atual], { negrito: true });
    atual += escrever(pdf, valor, [PAGINA.margem + 22, atual], { largura: LARGURA_UTIL - 22 }) + 2;
  }
  return atual + 6;
}

/**
 * Tabela com faixa de título. Sem `valor` nas linhas, sai só a lista.
 *
 * @param {any} pdf
 * @param {{titulo: string, coluna?: string, linhas: {descricao: string, valor?: string}[]}} tabela
 * @param {number} y
 */
function desenharTabela(pdf, { titulo, coluna = '', linhas }, y) {
  if (!linhas.length) return y;
  const inicio = garantirEspaco(pdf, y, 22);
  pdf.setFillColor(...VERDE);
  pdf.rect(PAGINA.margem, inicio - 5.5, LARGURA_UTIL, 8, 'F');
  const branco = { negrito: true, cor: [255, 255, 255] };
  escrever(pdf, titulo, [PAGINA.margem + 3, inicio], branco);
  if (coluna) escrever(pdf, coluna, [DIREITA - 3, inicio], { ...branco, alinhar: 'right' });

  let atual = inicio + 9;
  for (const { descricao, valor } of linhas) {
    atual = garantirEspaco(pdf, atual, 14);
    const largura = LARGURA_UTIL - (valor ? 45 : 6);
    const altura = escrever(pdf, descricao, [PAGINA.margem + 3, atual], { largura });
    if (valor) escrever(pdf, valor, [DIREITA - 3, atual], { alinhar: 'right' });
    linhaHorizontal(pdf, atual + altura - 2);
    atual += altura + 3;
  }
  return atual + 6;
}

function totalEPagamento(pdf, documento, y) {
  let atual = garantirEspaco(pdf, y + 4, 40);
  escrever(pdf, 'Total', [PAGINA.margem + 3, atual], { tamanho: 14, negrito: true });
  escrever(pdf, documento.total, [DIREITA - 3, atual], { tamanho: 16, negrito: true, cor: VERDE, alinhar: 'right' });
  atual += 8;
  if (documento.observacao) {
    atual += escrever(pdf, documento.observacao, [PAGINA.margem + 3, atual], { tamanho: 9, cor: CINZA }) + 3;
  }
  if (documento.pagamento.length) {
    atual = garantirEspaco(pdf, atual + 6, 8 + documento.pagamento.length * 6);
    escrever(pdf, 'Pagamento e contato', [PAGINA.margem, atual], { negrito: true, cor: VERDE });
    for (const linha of documento.pagamento) {
      atual += 6;
      escrever(pdf, linha, [PAGINA.margem, atual]);
    }
  }
  return atual;
}

function assinaturas(pdf, documento, y) {
  const atual = garantirEspaco(pdf, y + 28, 8);
  pdf.setDrawColor(...CINZA);
  pdf.setLineWidth(0.3);
  const meio = { tamanho: 9, cor: CINZA, alinhar: 'center' };
  pdf.line(PAGINA.margem, atual, PAGINA.margem + 75, atual);
  pdf.line(DIREITA - 75, atual, DIREITA, atual);
  escrever(pdf, documento.negocio, [PAGINA.margem + 37.5, atual + 5], meio);
  escrever(pdf, 'Cliente', [DIREITA - 37.5, atual + 5], meio);
}

/**
 * @param {any} JsPdf  construtor vindo de carregarJsPdf()
 * @param {DocumentoDoOrcamento} documento
 * @param {HTMLImageElement|null} logo
 * @returns {Blob}
 */
export function gerarPdf(JsPdf, documento, logo) {
  const pdf = new JsPdf({ unit: 'mm', format: 'a4' });
  pdf.setProperties({ title: `${documento.titulo} ${documento.codigo}`, author: documento.negocio });
  let y = cabecalho(pdf, documento, logo);
  y = dadosDoCliente(pdf, documento, y);
  const servicos = documento.servicos.map((descricao) => ({ descricao }));
  y = desenharTabela(pdf, { titulo: 'Serviços', linhas: servicos }, y);
  y = desenharTabela(pdf, { titulo: 'Produtos', coluna: 'Valor', linhas: documento.produtos }, y);
  y = totalEPagamento(pdf, documento, y);
  assinaturas(pdf, documento, y);
  return pdf.output('blob');
}
