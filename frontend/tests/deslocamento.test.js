import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PRECO_POR_KM, metrosParaKm, valorDoDeslocamento } from '../src/domain/deslocamento.js';
import { acharEndereco, calcularRota } from '../src/infra/rota.js';

const respostaJson = (corpo) => async () => ({ ok: true, json: async () => corpo });

describe('deslocamento', () => {
  it('cobra 5 reais por km', () => {
    assert.equal(PRECO_POR_KM, 5);
    assert.equal(valorDoDeslocamento(12.4), 62);
    assert.equal(valorDoDeslocamento(0.3), 1.5);
  });

  it('converte metros em km com uma casa decimal', () => {
    assert.equal(metrosParaKm(12437), 12.4);
    assert.equal(metrosParaKm(0), 0);
    assert.equal(metrosParaKm(Number.NaN), 0);
  });

  it('sem km não cobra nada', () => {
    assert.equal(valorDoDeslocamento(0), 0);
    assert.equal(valorDoDeslocamento(-3), 0);
  });
});

describe('rota', () => {
  it('acha o ponto de um endereço', async () => {
    const ponto = await acharEndereco('Rua A', respostaJson([{ lat: '-25.4', lon: '-49.2' }]));
    assert.deepEqual(ponto, { lat: -25.4, lon: -49.2 });
  });

  it('devolve null quando não acha o endereço', async () => {
    assert.equal(await acharEndereco('???', respostaJson([])), null);
  });

  it('devolve a distância e a linha da rota em [lat, lon]', async () => {
    const buscar = respostaJson({
      routes: [
        {
          distance: 5200,
          geometry: {
            coordinates: [
              [-49.2, -25.4],
              [-49.3, -25.5],
            ],
          },
        },
      ],
    });
    const rota = await calcularRota({ lat: -25.4, lon: -49.2 }, { lat: -25.5, lon: -49.3 }, buscar);
    assert.equal(rota?.metros, 5200);
    assert.deepEqual(rota?.linha, [
      [-25.4, -49.2],
      [-25.5, -49.3],
    ]);
  });

  it('devolve null quando não há caminho', async () => {
    const rota = await calcularRota({ lat: 0, lon: 0 }, { lat: 1, lon: 1 }, respostaJson({ routes: [] }));
    assert.equal(rota, null);
  });
});
