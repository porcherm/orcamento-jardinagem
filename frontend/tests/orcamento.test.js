import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calcularOrcamento, quantidadeDoServico } from '../src/domain/orcamento.js';
import { criarConfigPadrao } from '../src/domain/precos.js';

/** Pedido de 100 m² (10 × 10), só corte de grama, terreno normal, sem extras. */
const criarPedido = (mudancas = {}) => ({
  partes: [{ forma: 'retangulo', medidas: [10, 10] }],
  servicosSelecionados: ['corte'],
  quantidades: {},
  dificuldade: 'normal',
  deslocamento: '',
  descarte: '',
  ...mudancas,
});

const config = criarConfigPadrao(); // corte R$ 1/m², mínimo R$ 80, mato alto ×1,3

describe('calcularOrcamento', () => {
  it('serviço por m²: área × preço', () => {
    const resultado = calcularOrcamento(criarPedido(), config);
    assert.equal(resultado.areaTotal, 100);
    assert.equal(resultado.total, 100);
    assert.equal(resultado.valorMinimoAplicado, false);
  });

  it('aplica o fator de dificuldade nos serviços por m²', () => {
    const resultado = calcularOrcamento(criarPedido({ dificuldade: 'matoAlto' }), config);
    assert.equal(resultado.total, 130);
    assert.equal(resultado.itens[0].fator, 1.3);
  });

  it('soma vários serviços', () => {
    const resultado = calcularOrcamento(criarPedido({ servicosSelecionados: ['corte', 'rocada'] }), config);
    assert.equal(resultado.total, 250); // 100 + 150
  });

  it('serviço por planta: quantidade × preço, sem fator de dificuldade', () => {
    const pedido = criarPedido({
      servicosSelecionados: ['poda'],
      quantidades: { poda: '4' },
      dificuldade: 'dificil',
    });
    const resultado = calcularOrcamento(pedido, config);
    assert.equal(resultado.total, 120); // 4 × 30
    assert.equal(resultado.itens[0].descricao, 'Podas (4 plantas)');
  });

  it('serviço por planta sem quantidade digitada conta 1', () => {
    const resultado = calcularOrcamento(criarPedido({ servicosSelecionados: ['poda'] }), config);
    assert.equal(resultado.itens[0].descricao, 'Podas (1 planta)');
    assert.equal(resultado.itens[0].valor, 30);
  });

  it('soma deslocamento e descarte', () => {
    const resultado = calcularOrcamento(criarPedido({ deslocamento: '20', descarte: 15 }), config);
    assert.equal(resultado.total, 135);
    assert.deepEqual(
      resultado.itens.map((item) => item.tipo),
      ['servico', 'deslocamento', 'descarte'],
    );
  });

  it('cobra o valor mínimo quando o total fica abaixo dele', () => {
    const pedido = criarPedido({ partes: [{ forma: 'retangulo', medidas: [5, 5] }] }); // 25 m² = R$ 25
    const resultado = calcularOrcamento(pedido, config);
    assert.equal(resultado.subtotal, 25);
    assert.equal(resultado.total, 80);
    assert.equal(resultado.valorMinimoAplicado, true);
  });

  it('sem serviço marcado o total é 0 (não cobra só o deslocamento)', () => {
    const resultado = calcularOrcamento(criarPedido({ servicosSelecionados: [], deslocamento: 20 }), config);
    assert.equal(resultado.total, 0);
    assert.equal(resultado.valorMinimoAplicado, false);
  });

  it('sem medidas, o serviço por m² fica "a combinar" e não cobra o mínimo', () => {
    const resultado = calcularOrcamento(criarPedido({ partes: [{ forma: 'retangulo', medidas: [] }] }), config);
    assert.equal(resultado.itens[0].aCombinar, true);
    assert.equal(resultado.itens[0].valor, 0);
    assert.equal(resultado.total, 0);
  });

  it('serviço marcado com preço 0 (ex.: remoção) conta como cobrança e aplica o mínimo', () => {
    const pedido = criarPedido({ partes: [], servicosSelecionados: ['remocao'] });
    const resultado = calcularOrcamento(pedido, config);
    assert.equal(resultado.itens[0].valor, 0);
    assert.equal(resultado.total, config.valorMinimo);
  });

  it('sem nenhum serviço marcado o total é 0', () => {
    const resultado = calcularOrcamento(criarPedido({ servicosSelecionados: [] }), config);
    assert.equal(resultado.total, 0);
  });

  it('limitador é por metro linear: metros × preço, sem fator e sem depender da área', () => {
    const pedido = criarPedido({
      partes: [],
      servicosSelecionados: ['limitador'],
      quantidades: { limitador: '40,5' },
      dificuldade: 'dificil',
    });
    const [item] = calcularOrcamento(pedido, { ...config, valorMinimo: 0 }).itens;
    assert.equal(item.valor, 202.5);
    assert.equal(item.aCombinar, false);
    assert.match(item.descricao, /40,5 m/);
  });

  it('manta bidim também é por metro linear, sem usar a área do terreno', () => {
    const pedido = criarPedido({ servicosSelecionados: ['manta-bidim'], quantidades: { 'manta-bidim': '10' } });
    const [item] = calcularOrcamento(pedido, { ...config, valorMinimo: 0 }).itens;
    assert.equal(item.valor, 50);
    assert.match(item.descricao, /10 m/);
  });

  it('limitador sem metros digitados fica "a combinar"', () => {
    const pedido = criarPedido({ servicosSelecionados: ['limitador'] });
    const [item] = calcularOrcamento(pedido, config).itens;
    assert.equal(item.aCombinar, true);
    assert.equal(item.valor, 0);
  });

  it('arredonda para centavos', () => {
    const pedido = criarPedido({ partes: [{ forma: 'retangulo', medidas: [3.3, 3] }], dificuldade: 'matoAlto' });
    const resultado = calcularOrcamento(pedido, { ...config, valorMinimo: 0 });
    assert.equal(resultado.total, 12.87);
  });

  it('respeita a ordem da tabela de preços, não a ordem em que foram marcados', () => {
    const resultado = calcularOrcamento(criarPedido({ servicosSelecionados: ['rocada', 'corte'] }), config);
    assert.deepEqual(
      resultado.itens.map((item) => item.descricao),
      ['Corte de grama', 'Roçada alta (terreno)'],
    );
  });
});

describe('quantidadeDoServico', () => {
  it('usa 1 quando não foi digitado e 0 quando foi apagado', () => {
    assert.equal(quantidadeDoServico({ quantidades: {} }, 'poda'), 1);
    assert.equal(quantidadeDoServico({ quantidades: { poda: '' } }, 'poda'), 0);
    assert.equal(quantidadeDoServico({ quantidades: { poda: '2,7' } }, 'poda'), 2);
  });
});
