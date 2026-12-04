import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as Pedido from '../src/app/pedido.js';

describe('pedido na tela', () => {
  it('pedido vazio começa com uma parte retangular e corte de grama', () => {
    const pedido = Pedido.criarPedidoVazio();
    assert.equal(pedido.partes.length, 1);
    assert.equal(pedido.partes[0].forma, 'retangulo');
    assert.deepEqual(pedido.servicosSelecionados, ['corte']);
  });

  it('alterações não modificam o pedido original', () => {
    const original = Pedido.criarPedidoVazio();
    const novo = Pedido.alterarMedida(original, 0, 1, '8');
    assert.deepEqual(original.partes[0].medidas, []);
    assert.deepEqual(novo.partes[0].medidas, ['', '8']);
  });

  it('adicionar parte deixa a nova parte ativa', () => {
    const pedido = Pedido.adicionarParte(Pedido.criarPedidoVazio());
    assert.equal(pedido.partes.length, 2);
    assert.equal(pedido.parteAtiva, 1);
  });

  it('botões − e + somam na quantidade, partindo de 1 e sem ficar negativa', () => {
    const vazio = Pedido.criarPedidoVazio();
    assert.equal(Pedido.somarQuantidade(vazio, 'poda', 1).quantidades.poda, 2);
    const comTres = Pedido.alterarQuantidade(vazio, 'poda', '3');
    assert.equal(Pedido.somarQuantidade(comTres, 'poda', -1).quantidades.poda, 2);
    assert.equal(Pedido.somarQuantidade(Pedido.alterarQuantidade(vazio, 'poda', 0), 'poda', -1).quantidades.poda, 0);
    assert.equal(vazio.quantidades.poda, undefined, 'não altera o original');
  });

  it('não deixa remover a última parte', () => {
    const pedido = Pedido.criarPedidoVazio();
    assert.equal(Pedido.removerParte(pedido, 0), pedido);
  });

  it('remover uma parte volta a ativa para a primeira', () => {
    const pedido = Pedido.removerParte(Pedido.adicionarParte(Pedido.criarPedidoVazio()), 1);
    assert.equal(pedido.partes.length, 1);
    assert.equal(pedido.parteAtiva, 0);
  });

  it('trocar a forma limpa as medidas daquela parte', () => {
    const comMedida = Pedido.alterarMedida(Pedido.criarPedidoVazio(), 0, 0, '5');
    const trocado = Pedido.trocarForma(comMedida, 0, 'circulo');
    assert.deepEqual(trocado.partes[0], { forma: 'circulo', medidas: [] });
  });

  it('marcar e desmarcar serviço', () => {
    let pedido = Pedido.alternarServico(Pedido.criarPedidoVazio(), 'poda', true);
    assert.deepEqual(pedido.servicosSelecionados, ['corte', 'poda']);
    pedido = Pedido.alternarServico(pedido, 'corte', false);
    assert.deepEqual(pedido.servicosSelecionados, ['poda']);
    pedido = Pedido.alternarServico(pedido, 'poda', true);
    assert.deepEqual(pedido.servicosSelecionados, ['poda'], 'não duplica');
  });

  it('alterar quantidade', () => {
    const pedido = Pedido.alterarQuantidade(Pedido.criarPedidoVazio(), 'poda', '3');
    assert.deepEqual(pedido.quantidades, { poda: '3' });
  });
});

describe('normalizarPedido', () => {
  it('lixo vira pedido vazio', () => {
    assert.deepEqual(Pedido.normalizarPedido(null), Pedido.criarPedidoVazio());
    assert.deepEqual(Pedido.normalizarPedido(42), Pedido.criarPedidoVazio());
  });

  it('mantém dados válidos', () => {
    const exemplo = { ...Pedido.criarPedidoDeExemplo(), id: 'orc-1', cliente: 'Ana' };
    assert.deepEqual(Pedido.normalizarPedido(exemplo), exemplo);
  });

  it('remove partes com forma desconhecida e corrige campos inválidos', () => {
    const pedido = Pedido.normalizarPedido({
      partes: [
        { forma: 'hexagono', medidas: [] },
        { forma: 'triangulo', medidas: [3, 4] },
      ],
      parteAtiva: 7,
      dificuldade: 'impossivel',
      servicosSelecionados: ['corte', 5],
    });
    assert.deepEqual(pedido.partes, [{ forma: 'triangulo', medidas: [3, 4] }]);
    assert.equal(pedido.parteAtiva, 0);
    assert.equal(pedido.dificuldade, 'normal');
    assert.deepEqual(pedido.servicosSelecionados, ['corte']);
  });
});
