import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  arredondarCentavos,
  numeroParaCampo,
  paraInteiroNaoNegativo,
  paraNumeroPositivo,
} from '../src/shared/numeros.js';

describe('paraNumeroPositivo', () => {
  it('aceita números e textos com ponto ou vírgula', () => {
    assert.equal(paraNumeroPositivo(12), 12);
    assert.equal(paraNumeroPositivo('12.5'), 12.5);
    assert.equal(paraNumeroPositivo('12,5'), 12.5);
    assert.equal(paraNumeroPositivo('  7 '), 7);
  });

  it('entende o jeito brasileiro: milhar com ponto e decimal com vírgula', () => {
    assert.equal(paraNumeroPositivo('1.234,56'), 1234.56);
    assert.equal(paraNumeroPositivo('1.234.567'), 1234567);
    assert.equal(paraNumeroPositivo('1234,5'), 1234.5);
  });

  it('ignora "R$", "m", "m²" e espaços que a pessoa digitar junto', () => {
    assert.equal(paraNumeroPositivo('R$ 20'), 20);
    assert.equal(paraNumeroPositivo('r$1.200,50'), 1200.5);
    assert.equal(paraNumeroPositivo('12 m'), 12);
    assert.equal(paraNumeroPositivo('12,5m²'), 12.5);
  });

  it('não adivinha número no meio de texto', () => {
    for (const valor of ['12abc', '1,2,3', 'doze', '1e3', '12 metros e meio']) {
      assert.equal(paraNumeroPositivo(valor), 0, `valor: ${valor}`);
    }
  });

  it('transforma vazio, negativo, zero e lixo em 0', () => {
    for (const valor of ['', 'abc', '-3', -3, 0, NaN, Infinity, null, undefined, {}]) {
      assert.equal(paraNumeroPositivo(valor), 0, `valor: ${String(valor)}`);
    }
  });
});

describe('numeroParaCampo', () => {
  it('mostra com vírgula e sem separador de milhar, e volta igual pelo leitor', () => {
    assert.equal(numeroParaCampo(1.5), '1,5');
    assert.equal(numeroParaCampo(1200), '1200');
    for (const valor of [0.5, 1.3, 12, 1234.56]) assert.equal(paraNumeroPositivo(numeroParaCampo(valor)), valor);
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
