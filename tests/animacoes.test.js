import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { animarNumero, mostrarNumero, suavizarSaida } from '../src/ui/animar-numero.js';
import { indiceDaCascata } from '../src/ui/transicoes.js';
import { formatarMoeda } from '../src/shared/formatacao.js';

/** Só o que o animarNumero usa de um elemento. */
function elementoFalso() {
  const criar = () => ({ textContent: '', className: '', setAttribute() {} });
  const elemento = {
    filhos: [],
    texto: '',
    ownerDocument: { createElement: criar },
    replaceChildren(...filhos) {
      this.filhos = filhos;
    },
    set textContent(valor) {
      this.filhos = [];
      this.texto = valor;
    },
    get textContent() {
      return this.texto;
    },
  };
  return /** @type {any} */ (elemento);
}

/** Relógio de mentira: cada quadro avança 100 ms. */
function relogioFalso() {
  let instante = 0;
  const fila = [];
  return {
    opcoes: { agora: () => instante, pedirQuadro: (quadro) => fila.push(quadro), reduzirMovimento: false },
    avancar() {
      instante += 100;
      fila.shift()?.();
    },
    pendentes: () => fila.length,
  };
}

describe('suavizarSaida', () => {
  it('vai de 0 a 1 sempre crescendo', () => {
    assert.equal(suavizarSaida(0), 0);
    assert.equal(suavizarSaida(1), 1);
    const valores = Array.from({ length: 101 }, (_, i) => suavizarSaida(i / 100));
    assert.ok(valores.every((valor, i) => i === 0 || valor > valores[i - 1]));
  });
});

describe('animarNumero', () => {
  it('não passa do final, e termina com o texto exatamente formatado', () => {
    const elemento = elementoFalso();
    const relogio = relogioFalso();
    animarNumero(elemento, 144.8, formatarMoeda, relogio.opcoes);
    const [paraLeitor, visivel] = elemento.filhos;
    const vistos = [];
    while (relogio.pendentes()) {
      assert.equal(paraLeitor.textContent, formatarMoeda(144.8), 'o leitor só tem o valor final');
      vistos.push(Number(visivel.textContent.replace(/[^\d,]/g, '').replace(',', '.')));
      relogio.avancar();
    }
    assert.ok(vistos.every((valor) => valor <= 144.8));
    assert.equal(elemento.textContent, formatarMoeda(144.8));
    assert.equal(elemento.filhos.length, 0);
  });

  it('com reduzir movimento mostra o final na hora', () => {
    const elemento = elementoFalso();
    const relogio = relogioFalso();
    animarNumero(elemento, 50, formatarMoeda, { ...relogio.opcoes, reduzirMovimento: true });
    assert.equal(elemento.textContent, formatarMoeda(50));
    assert.equal(relogio.pendentes(), 0);
  });

  it('um valor direto cancela a contagem, que não volta a escrever', () => {
    const elemento = elementoFalso();
    const relogio = relogioFalso();
    animarNumero(elemento, 100, formatarMoeda, relogio.opcoes);
    mostrarNumero(elemento, 7, formatarMoeda);
    relogio.avancar();
    assert.equal(elemento.textContent, formatarMoeda(7));
    assert.equal(relogio.pendentes(), 0);
  });
});

describe('cascata', () => {
  it('o atraso é limitado: o item 20 entra junto com o 8º', () => {
    assert.equal(indiceDaCascata(0), 0);
    assert.equal(indiceDaCascata(3), 3);
    assert.equal(indiceDaCascata(20), indiceDaCascata(8));
  });
});
