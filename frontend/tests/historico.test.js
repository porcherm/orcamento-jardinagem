import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  apagarOrcamento,
  criarRegistro,
  filtrarHistorico,
  gerarIdDeOrcamento,
  normalizarHistorico,
  removerDoHistorico,
  restaurarNoHistorico,
  salvarNoHistorico,
  alterarStatusNoHistorico,
  codigoDoOrcamento,
  contarPorStatus,
  filtrarPorStatus,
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

  it('descarta total NaN ou infinito (NaN também é "number")', () => {
    assert.deepEqual(normalizarHistorico([registro('a', { total: NaN }), registro('b', { total: Infinity })]), []);
  });

  it('datas NaN viram datas válidas (formatar data inválida quebra a tela)', () => {
    const [item] = normalizarHistorico([registro('a', { salvoEm: NaN, criadoEm: NaN, datas: { salvo: NaN } })]);
    assert.equal(item.salvoEm, 0);
    assert.equal(item.criadoEm, 0);
    assert.deepEqual(item.datas, { salvo: 0 });
  });
});

describe('apagarOrcamento', () => {
  const lista = [registro('a'), registro('b'), registro('c')];

  it('apagar o orçamento aberto dá código novo a ele', () => {
    const apagado = apagarOrcamento(lista, { id: 'b', cliente: 'Ana' }, 'b', 'novo');
    assert.deepEqual(
      apagado.historico.map((r) => r.id),
      ['a', 'c'],
    );
    assert.deepEqual(apagado.pedido, { id: 'novo', cliente: 'Ana' });
  });

  it('desfazer devolve o registro e o código antigo: salvar de novo não duplica', () => {
    const apagado = apagarOrcamento(lista, { id: 'b' }, 'b', 'novo');
    const desfeito = apagado.desfazer(apagado.historico, apagado.pedido);
    assert.deepEqual(
      desfeito.historico.map((r) => r.id),
      ['a', 'b', 'c'],
    );
    assert.equal(desfeito.pedido.id, 'b');
    const salvo = salvarNoHistorico(desfeito.historico, registro(desfeito.pedido.id));
    assert.deepEqual(
      salvo.map((r) => r.id),
      ['b', 'a', 'c'],
    );
  });

  it('apagar outro orçamento não mexe no aberto, nem ao desfazer', () => {
    const aberto = { id: 'a' };
    const apagado = apagarOrcamento(lista, aberto, 'c', 'novo');
    assert.equal(apagado.pedido, aberto);
    assert.equal(apagado.desfazer(apagado.historico, aberto).pedido, aberto);
  });

  it('se outro orçamento foi aberto antes de desfazer, ele continua como está', () => {
    const apagado = apagarOrcamento(lista, { id: 'b' }, 'b', 'novo');
    const outro = { id: 'orcamento-novo' };
    assert.equal(apagado.desfazer(apagado.historico, outro).pedido, outro);
  });

  it('id inexistente devolve null', () => {
    assert.equal(apagarOrcamento(lista, { id: 'a' }, 'x'), null);
  });
});

describe('gerarIdDeOrcamento', () => {
  it('gera ids diferentes', () => {
    assert.notEqual(gerarIdDeOrcamento(1), gerarIdDeOrcamento(1));
  });
});

describe('status no histórico', () => {
  it('orçamento novo nasce "Não enviado" com a data de criação', () => {
    const novo = criarRegistro({ id: 'x', cliente: 'Ana', endereco: '' }, { areaTotal: 1, total: 10, itens: [] }, 42);
    assert.equal(novo.status, 'salvo');
    assert.equal(novo.criadoEm, 42);
    assert.deepEqual(novo.datas, { salvo: 42 });
  });

  it('salvar de novo mantém status, datas e criação', () => {
    const lista = [registro('a', { status: 'aprovado', datas: { aprovado: 5 }, criadoEm: 1 })];
    const nova = salvarNoHistorico(
      lista,
      registro('a', { status: 'salvo', datas: { salvo: 9 }, criadoEm: 9, total: 300 }),
    );
    assert.equal(nova[0].total, 300);
    assert.equal(nova[0].status, 'aprovado');
    assert.equal(nova[0].criadoEm, 1);
  });

  it('muda o status sem mudar a ordem', () => {
    const lista = [registro('a', { status: 'enviado', datas: {} }), registro('b', { status: 'enviado', datas: {} })];
    const nova = alterarStatusNoHistorico(lista, 'b', 'aprovado', 7);
    assert.deepEqual(
      nova.map((r) => [r.id, r.status]),
      [
        ['a', 'enviado'],
        ['b', 'aprovado'],
      ],
    );
  });

  it('filtra e conta por status', () => {
    const lista = [
      registro('a', { status: 'pago' }),
      registro('b', { status: 'enviado' }),
      registro('c', { status: 'pago' }),
    ];
    assert.deepEqual(
      filtrarPorStatus(lista, 'pago').map((r) => r.id),
      ['a', 'c'],
    );
    assert.equal(filtrarPorStatus(lista, 'todos').length, 3);
    assert.deepEqual(contarPorStatus(lista), { todos: 3, salvo: 0, enviado: 1, aprovado: 0, feito: 0, pago: 2 });
  });

  it('orçamentos antigos (sem status) entram como "Não enviado"', () => {
    const [antigo] = normalizarHistorico([registro('a', { salvoEm: 77 })]);
    assert.equal(antigo.status, 'salvo');
    assert.equal(antigo.criadoEm, 77);
    assert.deepEqual(antigo.datas, { salvo: 77 });
    const [estranho] = normalizarHistorico([
      registro('b', { status: 'cancelado', datas: { pago: 'ontem', feito: 3 } }),
    ]);
    assert.equal(estranho.status, 'salvo');
    assert.deepEqual(estranho.datas, { feito: 3 });
  });

  it('código curto do orçamento e busca por ele', () => {
    assert.equal(codigoDoOrcamento('orc-lz8k2x-a1b2'), '2XA1B2');
    const lista = [registro('orc-lz8k2x-a1b2', { cliente: 'Ana' })];
    assert.equal(filtrarHistorico(lista, '2xa1b2').length, 1);
  });
});
