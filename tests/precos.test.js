import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CONFIG_PADRAO,
  criarConfigPadrao,
  fatorDaDificuldade,
  mesclarComPadrao,
  rotuloDaUnidade,
} from '../src/domain/precos.js';

describe('CONFIG_PADRAO', () => {
  it('não pode ser alterado sem querer', () => {
    assert.throws(() => {
      CONFIG_PADRAO.servicos[0].preco = 999;
    }, TypeError);
  });

  it('criarConfigPadrao devolve uma cópia editável', () => {
    const copia = criarConfigPadrao();
    copia.servicos[0].preco = 999;
    assert.notEqual(CONFIG_PADRAO.servicos[0].preco, 999);
  });
});

describe('mesclarComPadrao', () => {
  it('sem nada salvo, usa o padrão', () => {
    assert.deepEqual(mesclarComPadrao(null), criarConfigPadrao());
    assert.deepEqual(mesclarComPadrao('lixo'), criarConfigPadrao());
  });

  it('mantém preços e nomes que o usuário mudou', () => {
    const config = mesclarComPadrao({ servicos: [{ id: 'corte', nome: 'Corte', preco: 1.2 }] });
    const corte = config.servicos.find((s) => s.id === 'corte');
    assert.equal(corte.nome, 'Corte');
    assert.equal(corte.preco, 1.2);
  });

  it('inclui serviços novos do padrão em configs antigas', () => {
    const config = mesclarComPadrao({ servicos: [{ id: 'corte', nome: 'Corte', preco: 1 }] });
    assert.ok(config.servicos.some((s) => s.id === 'poda'));
    assert.equal(config.servicos.length, CONFIG_PADRAO.servicos.length);
  });

  it('valores inválidos voltam ao padrão', () => {
    const config = mesclarComPadrao({
      servicos: [{ id: 'corte', nome: '   ', preco: -5 }],
      valorMinimo: 'abc',
      fatores: { matoAlto: 0.5, dificil: 2 },
    });
    const corte = config.servicos.find((s) => s.id === 'corte');
    assert.equal(corte.nome, 'Corte de grama');
    assert.equal(corte.preco, 1);
    assert.equal(config.valorMinimo, CONFIG_PADRAO.valorMinimo);
    assert.equal(config.fatores.matoAlto, CONFIG_PADRAO.fatores.matoAlto);
    assert.equal(config.fatores.dificil, 2);
  });

  it('a unidade do serviço sempre vem do padrão', () => {
    const config = mesclarComPadrao({ servicos: [{ id: 'poda', nome: 'Podas', preco: 30, unidade: 'm2' }] });
    assert.equal(config.servicos.find((s) => s.id === 'poda').unidade, 'planta');
  });

  it('guarda telefone e Pix', () => {
    const config = mesclarComPadrao({ contato: { telefone: '51 99999-0000', pix: 'chave' } });
    assert.deepEqual(config.contato, { telefone: '51 99999-0000', pix: 'chave' });
  });
});

describe('ajudantes', () => {
  it('rotuloDaUnidade', () => {
    assert.equal(rotuloDaUnidade({ unidade: 'm2' }), '/m²');
    assert.equal(rotuloDaUnidade({ unidade: 'planta' }), '/planta');
  });

  it('fatorDaDificuldade usa 1 quando não conhece a dificuldade', () => {
    const config = criarConfigPadrao();
    assert.equal(fatorDaDificuldade(config, 'matoAlto'), 1.3);
    assert.equal(fatorDaDificuldade(config, 'inexistente'), 1);
  });
});
