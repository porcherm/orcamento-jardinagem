import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FORMAS, calcularAreaDaParte, calcularAreaTotal, medidasNumericas, obterForma } from '../src/domain/formas.js';

describe('calcularAreaDaParte', () => {
  it('retângulo: comprimento × largura', () => {
    assert.equal(calcularAreaDaParte({ forma: 'retangulo', medidas: [12, 8] }), 96);
  });

  it('triângulo: base × altura ÷ 2', () => {
    assert.equal(calcularAreaDaParte({ forma: 'triangulo', medidas: [10, 6] }), 30);
  });

  it('trapézio: (lado maior + lado menor) ÷ 2 × altura', () => {
    assert.equal(calcularAreaDaParte({ forma: 'trapezio', medidas: [10, 6, 5] }), 40);
  });

  it('círculo: π × raio²', () => {
    assert.ok(Math.abs(calcularAreaDaParte({ forma: 'circulo', medidas: [10] }) - 78.5398) < 0.001);
  });

  it('aceita medidas digitadas com vírgula', () => {
    assert.equal(calcularAreaDaParte({ forma: 'retangulo', medidas: ['2,5', '4'] }), 10);
  });

  it('medida faltando resulta em área 0, sem quebrar', () => {
    assert.equal(calcularAreaDaParte({ forma: 'retangulo', medidas: [] }), 0);
    assert.equal(calcularAreaDaParte({ forma: 'trapezio', medidas: [10] }), 0);
  });

  it('forma desconhecida gera erro claro', () => {
    assert.throws(() => calcularAreaDaParte({ forma: 'hexagono', medidas: [1] }), /desconhecida/);
  });
});

describe('calcularAreaTotal', () => {
  it('soma todas as partes do terreno', () => {
    const partes = [
      { forma: 'retangulo', medidas: [10, 5] },
      { forma: 'triangulo', medidas: [4, 5] },
    ];
    assert.equal(calcularAreaTotal(partes), 60);
  });

  it('terreno sem partes tem área 0', () => {
    assert.equal(calcularAreaTotal([]), 0);
  });
});

describe('medidasNumericas', () => {
  it('devolve um número por campo da forma', () => {
    assert.deepEqual(medidasNumericas({ forma: 'trapezio', medidas: ['3'] }), [3, 0, 0]);
  });
});

describe('FORMAS', () => {
  it('toda forma tem nome, campos e cálculo', () => {
    for (const [id, forma] of Object.entries(FORMAS)) {
      assert.ok(forma.nome, id);
      assert.ok(forma.campos.length > 0, id);
      assert.equal(typeof obterForma(id).calcularArea, 'function');
    }
  });
});
