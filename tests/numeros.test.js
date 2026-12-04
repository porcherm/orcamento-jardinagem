import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { arredondarCentavos, paraInteiroNaoNegativo, paraNumeroPositivo } from '../src/shared/numeros.js';

describe('paraNumeroPositivo', () => {
  it('aceita números e textos com ponto ou vírgula', () => {
    assert.equal(paraNumeroPositivo(12), 12);
    assert.equal(paraNumeroPositivo('12.5'), 12.5);
    assert.equal(paraNumeroPositivo('12,5'), 12.5);
    assert.equal(paraNumeroPositivo('  7 '), 7);
  });

  it('transforma vazio, negativo, zero e lixo em 0', () => {
    for (const valor of ['', 'abc', '-3', -3, 0, NaN, Infinity, null, undefined, {}]) {
      assert.equal(paraNumeroPositivo(valor), 0, `valor: ${String(valor)}`);
    }
  });
});

describe('paraInteiroNaoNegativo', () => {
  it('descarta casas decimais', () => {
    assert.equal(paraInteiroNaoNegativo('3,9'), 3);
    assert.equal(paraInteiroNaoNegativo(''), 0);
  });
});

describe('arredondarCentavos', () => {
  it('corrige erro de ponto flutuante', () => {
    assert.equal(arredondarCentavos(0.1 + 0.2), 0.3);
    assert.equal(arredondarCentavos(124.79999999), 124.8);
  });
});
