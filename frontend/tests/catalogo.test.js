import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CATEGORIAS,
  buscarNoCatalogo,
  calcularItensDoCatalogo,
  criarCatalogoPadrao,
  criarIdDoItem,
  descreverQuantidadeDoItem,
  mesclarCatalogo,
  proximaQuantidade,
} from '../src/domain/catalogo.js';
import { calcularOrcamento } from '../src/domain/orcamento.js';
import { criarConfigPadrao, mesclarComPadrao } from '../src/domain/precos.js';
import { montarMensagem } from '../src/domain/mensagem.js';
import * as Pedido from '../src/app/pedido.js';

const catalogo = criarCatalogoPadrao();
const item = (id) => catalogo.find((i) => i.id === id);

describe('catálogo padrão', () => {
  it('tem as 5 categorias, sem item repetido, e quase todos começam sem preço', () => {
    assert.equal(CATEGORIAS.length, 5);
    const ids = catalogo.map((i) => i.id);
    assert.equal(new Set(ids).size, ids.length, 'ids únicos');
    for (const categoria of CATEGORIAS)
      assert.ok(
        catalogo.some((i) => i.categoria === categoria.id),
        categoria.id,
      );
    assert.equal(item('clusia').preco, null);
    assert.ok(!catalogo.some((i) => ['samambaia', 'topete-de-cardeal', 'capim-barba-de-bode'].includes(i.id)));
  });

  it('espécie repetida no catálogo original fica só na primeira categoria', () => {
    assert.equal(item('margarida-do-campo').categoria, 'flores');
    assert.equal(item('grama-batatais').categoria, 'gramas');
    assert.equal(item('lanterninha').categoria, 'ornamentais');
  });

  it('unidades: gramas por m², plantas por muda, materiais por saco', () => {
    assert.equal(item('grama-esmeralda').unidade, 'm²');
    assert.equal(item('agapanto').unidade, 'muda');
    assert.equal(item('casca-de-pinus').unidade, 'saco');
  });

  it('itens com preço e unidade de fábrica: moréia por balde, buxinho e acabamentos', () => {
    assert.deepEqual([item('moreia').unidade, item('moreia').preco], ['balde', 28]);
    assert.equal(item('buxinho').preco, 45);
    assert.deepEqual([item('limitador-de-grama').unidade, item('limitador-de-grama').preco], ['m²', 6]);
    assert.deepEqual([item('manta-bidim').unidade, item('manta-bidim').preco], ['m²', 10]);
    assert.deepEqual([item('pisante').unidade, item('pisante').preco], ['unidade', 50]);
    assert.equal(item('pisante').categoria, 'materiais');
  });

  it('id sem acento e sem espaço', () => {
    assert.equal(criarIdDoItem('Grama São Carlos'), 'grama-sao-carlos');
    assert.equal(criarIdDoItem('Húmus de minhoca'), 'humus-de-minhoca');
  });
});

describe('mesclarCatalogo', () => {
  it('mantém os preços salvos e limpa os inválidos', () => {
    const mesclado = mesclarCatalogo([
      { id: 'agapanto', preco: 15 },
      { id: 'moreia', preco: -3 },
      { id: 'clusia', preco: 'caro' },
      { id: 'planta-que-sumiu', preco: 99 },
    ]);
    assert.equal(mesclado.find((i) => i.id === 'agapanto').preco, 15);
    assert.equal(mesclado.find((i) => i.id === 'moreia').preco, 28, 'preço inválido volta ao de fábrica');
    assert.equal(mesclado.find((i) => i.id === 'clusia').preco, null);
    assert.equal(mesclado.length, catalogo.length, 'item desconhecido não entra');
  });

  it('configuração antiga (sem catálogo) ganha o catálogo inteiro', () => {
    assert.equal(mesclarComPadrao({ servicos: [] }).catalogo.length, catalogo.length);
  });
});

describe('quantidades', () => {
  it('plural certo para cada unidade', () => {
    assert.equal(descreverQuantidadeDoItem(1, 'muda'), '1 muda');
    assert.equal(descreverQuantidadeDoItem(5, 'muda'), '5 mudas');
    assert.equal(descreverQuantidadeDoItem(2, 'saco'), '2 sacos');
    assert.equal(descreverQuantidadeDoItem(3, 'balde'), '3 baldes');
    assert.equal(descreverQuantidadeDoItem(12.5, 'm²'), '12,5 m²');
  });

  it('o primeiro + numa grama já usa a área do terreno; depois soma de 1 em 1', () => {
    assert.equal(proximaQuantidade(item('grama-esmeralda'), 0, 1, 95.2), 96);
    assert.equal(proximaQuantidade(item('grama-esmeralda'), 96, 1, 95.2), 97);
    assert.equal(proximaQuantidade(item('grama-esmeralda'), 0, 1, 0), 1, 'sem área medida começa em 1');
    assert.equal(proximaQuantidade(item('agapanto'), 0, 1, 95.2), 1, 'muda não usa a área');
    assert.equal(proximaQuantidade(item('agapanto'), 0, -1, 0), 0, 'nunca negativa');
  });
});

describe('itens do catálogo no orçamento', () => {
  const comPrecos = mesclarCatalogo([
    { id: 'agapanto', preco: 15 },
    { id: 'grama-esmeralda', preco: 12.5 },
  ]);

  it('quantidade × preço; sem preço vira "a combinar" com valor 0', () => {
    const itens = calcularItensDoCatalogo(
      { agapanto: '5', 'grama-esmeralda': '10,5', 'casca-de-pinus': 2, clusia: 0 },
      comPrecos,
    );
    assert.deepEqual(itens, [
      { tipo: 'material', descricao: 'Grama-esmeralda (10,5 m²)', valor: 131.25, aCombinar: false },
      { tipo: 'material', descricao: 'Agapanto (5 mudas)', valor: 75, aCombinar: false },
      { tipo: 'material', descricao: 'Casca de pinus (2 sacos)', valor: 0, aCombinar: true },
    ]);
  });

  it('mudas e sacos não aceitam meia unidade', () => {
    assert.equal(calcularItensDoCatalogo({ agapanto: '2,7' }, comPrecos)[0].descricao, 'Agapanto (2 mudas)');
  });

  it('entram no total sem fator de dificuldade, e sozinhos já contam para o valor mínimo', () => {
    const config = { ...criarConfigPadrao(), catalogo: comPrecos };
    const pedido = {
      ...Pedido.criarPedidoVazio(),
      servicosSelecionados: [],
      dificuldade: 'dificil',
      materiais: { agapanto: 2 },
    };
    const resultado = calcularOrcamento(pedido, config);
    assert.equal(resultado.subtotal, 30);
    assert.equal(resultado.total, 80, 'mínimo de R$ 80');
    assert.equal(resultado.valorMinimoAplicado, true);
  });

  it('só itens sem preço não geram cobrança', () => {
    const pedido = { ...Pedido.criarPedidoVazio(), servicosSelecionados: [], materiais: { clusia: 3 } };
    assert.equal(calcularOrcamento(pedido, criarConfigPadrao()).total, 0);
  });

  it('a mensagem ganha a seção de plantas e materiais', () => {
    const config = { ...criarConfigPadrao(), catalogo: comPrecos };
    const pedido = { ...Pedido.criarPedidoDeExemplo(), materiais: { agapanto: 5, 'casca-de-pinus': 1 } };
    const resultado = calcularOrcamento(pedido, config);
    const mensagem = montarMensagem({ ...pedido, resultado, contato: { telefone: '', pix: '' } }).replace(/ /g, ' ');
    assert.match(
      mensagem,
      /\*Produtos:\*\nAgapanto \(5 mudas\): R\$ 75,00\nCasca de pinus \(1 saco\): a combinar\n\n\*Total/,
    );
  });
});

describe('busca no catálogo', () => {
  it('sem acento e sem maiúscula', () => {
    assert.deepEqual(
      buscarNoCatalogo(catalogo, 'MOREIA').map((i) => i.nome),
      ['Moréia'],
    );
    assert.ok(buscarNoCatalogo(catalogo, 'grama').length >= 8);
    assert.equal(buscarNoCatalogo(catalogo, '  ').length, catalogo.length);
  });
});

describe('pedido com plantas e materiais', () => {
  it('guarda a quantidade e sobrevive a dados estranhos salvos', () => {
    const pedido = Pedido.alterarMaterial(Pedido.criarPedidoVazio(), 'agapanto', '3');
    assert.deepEqual(pedido.materiais, { agapanto: '3' });
    assert.deepEqual(Pedido.normalizarPedido({ materiais: { agapanto: 2, ruim: { x: 1 } } }).materiais, {
      agapanto: 2,
    });
    assert.deepEqual(Pedido.normalizarPedido({ materiais: 'lixo' }).materiais, {});
  });
});
