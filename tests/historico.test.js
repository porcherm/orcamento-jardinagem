import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  criarRegistro,
  filtrarHistorico,
  gerarIdDeOrcamento,
  normalizarHistorico,
  removerDoHistorico,
  restaurarNoHistorico,
  salvarNoHistorico,
} from '../src/domain/historico.js';

const registro = (id, mudancas = {}) => ({
  id,
  salvoEm: 0,
  cliente: '',
  endereco: '',
  areaTotal: 0,
  total: 100,
  resumoDosServicos: '',
  pedido: {},
  ...mudancas,
});

describe('salvarNoHistorico', () => {
  it('coloca o mais novo no topo sem alterar a lista original', () => {
    const original = [registro('a')];
    const nova = salvarNoHistorico(original, registro('b'));
    assert.deepEqual(
      nova.map((r) => r.id),
      ['b', 'a'],
    );
    assert.equal(original.length, 1);
  });

  it('salvar de novo o mesmo orçamento atualiza em vez de duplicar', () => {
    const lista = [registro('a', { total: 100 }), registro('b')];
    const nova = salvarNoHistorico(lista, registro('a', { total: 150 }));
    assert.deepEqual(
      nova.map((r) => r.id),
      ['a', 'b'],
    );
    assert.equal(nova[0].total, 150);
  });

  it('respeita o limite', () => {
    const lista = [registro('a'), registro('b'), registro('c')];
    assert.equal(salvarNoHistorico(lista, registro('d'), 3).length, 3);
  });
});

describe('removerDoHistorico e restaurarNoHistorico', () => {
  it('remove e devolve o que foi removido', () => {
    const { historico, removido, posicao } = removerDoHistorico([registro('a'), registro('b'), registro('c')], 'b');
    assert.deepEqual(
      historico.map((r) => r.id),
      ['a', 'c'],
    );
    assert.equal(removido.id, 'b');
    assert.equal(posicao, 1);
  });

  it('desfazer volta o registro para a mesma posição', () => {
    const lista = [registro('a'), registro('b'), registro('c')];
    const { historico, removido, posicao } = removerDoHistorico(lista, 'b');
    assert.deepEqual(
      restaurarNoHistorico(historico, removido, posicao).map((r) => r.id),
      ['a', 'b', 'c'],
    );
  });

  it('id inexistente não muda nada', () => {
    const lista = [registro('a')];
    const resultado = removerDoHistorico(lista, 'x');
    assert.equal(resultado.historico, lista);
    assert.equal(resultado.removido, null);
  });
});

describe('filtrarHistorico', () => {
  const lista = [
    registro('1', { cliente: 'Dona Lúcia', endereco: 'Morada do Vale' }),
    registro('2', { cliente: 'Seu João', endereco: 'Centro' }),
  ];

  it('busca por cliente ignorando acentos e maiúsculas', () => {
    assert.deepEqual(
      filtrarHistorico(lista, 'LUCIA').map((r) => r.id),
      ['1'],
    );
  });

  it('busca por endereço', () => {
    assert.deepEqual(
      filtrarHistorico(lista, 'centro').map((r) => r.id),
      ['2'],
    );
  });

  it('busca vazia devolve tudo', () => {
    assert.equal(filtrarHistorico(lista, '  ').length, 2);
  });
});

describe('criarRegistro', () => {
  it('guarda o resumo e uma cópia independente do pedido', () => {
    const pedido = { id: 'x', cliente: ' Ana ', endereco: 'Centro', partes: [{ forma: 'retangulo', medidas: [1, 1] }] };
    const resultado = {
      areaTotal: 1,
      total: 80,
      itens: [
        { tipo: 'servico', descricao: 'Corte de grama', valor: 1 },
        { tipo: 'deslocamento', descricao: 'Deslocamento', valor: 10 },
      ],
    };
    const salvo = criarRegistro(pedido, resultado, 123);
    assert.equal(salvo.cliente, 'Ana');
    assert.equal(salvo.salvoEm, 123);
    assert.equal(salvo.resumoDosServicos, 'Corte de grama');
    pedido.partes[0].medidas[0] = 99;
    assert.equal(salvo.pedido.partes[0].medidas[0], 1);
  });
});

describe('normalizarHistorico', () => {
  it('descarta dados corrompidos', () => {
    assert.deepEqual(normalizarHistorico('lixo'), []);
    assert.deepEqual(
      normalizarHistorico([null, { id: 1 }, registro('ok')]).map((r) => r.id),
      ['ok'],
    );
  });
});

describe('gerarIdDeOrcamento', () => {
  it('gera ids diferentes', () => {
    assert.notEqual(gerarIdDeOrcamento(1), gerarIdDeOrcamento(1));
  });
});
