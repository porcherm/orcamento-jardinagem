/**
 * Desenha a parte do terreno em escala, com as medidas escritas em volta.
 * Devolve o conteúdo do <svg> como texto (função pura, testável).
 */
import { medidasNumericas } from '../domain/formas.js';
import { formatarNumero } from '../shared/formatacao.js';
import { escaparHtml } from './html.js';

const MARGEM = 44;
const CONTORNO = 'stroke="#2c6b25" stroke-width="2" filter="url(#sombra)" fill="url(#grama)"';

const DEFINICOES = `<defs>
  <pattern id="grama" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
    <rect width="14" height="28" fill="var(--g1)"/><rect x="14" width="14" height="28" fill="var(--g2)"/>
  </pattern>
  <filter id="sombra"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-opacity=".18"/></filter>
</defs>`;

/**
 * @param {import('../domain/formas.js').ParteDoTerreno} parte
 * @param {{largura: number, altura: number, titulo: string}} area
 * @returns {string}
 */
export function gerarSvgDoTerreno(parte, { largura, altura, titulo }) {
  const medidas = medidasNumericas(parte);
  const texto = criarEscritorDeTexto(largura);
  const desenhar = DESENHOS[parte.forma];
  const corpo =
    medidas.some((medida) => medida === 0) || !desenhar
      ? texto(largura / 2, altura / 2, 'Digite as medidas')
      : desenhar(medidas, { largura, altura, texto });

  return DEFINICOES + corpo + texto(12, 22, titulo, 'start');
}

/** Escala para a forma caber no espaço disponível, mantendo a proporção. */
function calcularEscala(larguraReal, alturaReal, { largura, altura }) {
  return Math.min((largura - MARGEM * 2) / larguraReal, (altura - MARGEM * 2) / alturaReal);
}

function criarEscritorDeTexto(largura) {
  const tamanho = largura < 420 ? 12 : 14;
  return (x, y, conteudo, ancora = 'middle') =>
    `<text x="${x}" y="${y}" text-anchor="${ancora}" font-size="${tamanho}" font-weight="600" fill="currentColor">${escaparHtml(conteudo)}</text>`;
}

const metros = (valor) => `${formatarNumero(valor)} m`;

const DESENHOS = {
  retangulo([comprimento, larguraReal], tela) {
    const escala = calcularEscala(comprimento, larguraReal, tela);
    const w = comprimento * escala;
    const h = larguraReal * escala;
    const x = (tela.largura - w) / 2;
    const y = (tela.altura - h) / 2;
    return [
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" ${CONTORNO}/>`,
      tela.texto(tela.largura / 2, y - 12, metros(comprimento)),
      `<g transform="translate(${x + w + 12},${tela.altura / 2}) rotate(90)">${tela.texto(0, 0, metros(larguraReal))}</g>`,
    ].join('');
  },

  triangulo([base, alturaReal], tela) {
    const escala = calcularEscala(base, alturaReal, tela);
    const w = base * escala;
    const h = alturaReal * escala;
    const x = (tela.largura - w) / 2;
    const y = (tela.altura - h) / 2;
    return [
      `<polygon points="${x},${y + h} ${x + w},${y + h} ${x + w / 2},${y}" ${CONTORNO}/>`,
      `<line x1="${x + w / 2}" y1="${y}" x2="${x + w / 2}" y2="${y + h}" stroke="currentColor" stroke-dasharray="4 4" opacity=".6"/>`,
      tela.texto(tela.largura / 2, y + h + 22, metros(base)),
      tela.texto(x + w / 2 + 8, y + h / 2, metros(alturaReal), 'start'),
    ].join('');
  },

  trapezio([ladoMaior, ladoMenor, alturaReal], tela) {
    const escala = calcularEscala(Math.max(ladoMaior, ladoMenor), alturaReal, tela);
    const baixo = ladoMaior * escala;
    const cima = ladoMenor * escala;
    const h = alturaReal * escala;
    const centro = tela.largura / 2;
    const y = (tela.altura - h) / 2;
    return [
      `<polygon points="${centro - baixo / 2},${y + h} ${centro + baixo / 2},${y + h} ${centro + cima / 2},${y} ${centro - cima / 2},${y}" ${CONTORNO}/>`,
      tela.texto(centro, y + h + 22, metros(ladoMaior)),
      tela.texto(centro, y - 10, metros(ladoMenor)),
      tela.texto(centro + Math.max(baixo, cima) / 2 + 8, y + h / 2, metros(alturaReal), 'start'),
    ].join('');
  },

  circulo([diametro], tela) {
    const raio = (diametro * calcularEscala(diametro, diametro, tela)) / 2;
    const cx = tela.largura / 2;
    const cy = tela.altura / 2;
    return [
      `<circle cx="${cx}" cy="${cy}" r="${raio}" ${CONTORNO}/>`,
      `<line x1="${cx - raio}" y1="${cy}" x2="${cx + raio}" y2="${cy}" stroke="#fff" stroke-dasharray="5 4"/>`,
      tela.texto(cx, cy - raio - 10, `⌀ ${metros(diametro)}`),
    ].join('');
  },
};
