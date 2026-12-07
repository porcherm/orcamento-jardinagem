import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  criarLinkDeResposta,
  criarLinkDoCliente,
  criarOrcamentoDoCliente,
  lerLinkDoCliente,
  telefoneParaWhatsApp,
} from '../src/domain/link-do-cliente.js';

const BASE = 'https://porcherm.github.io/orcamento-jardinagem/';
const orcamento = criarOrcamentoDoCliente({
  codigo: 'ABC123',
  cliente: 'Dona Lúcia',
  endereco: 'Morada do Vale',
  resultado: {
    areaTotal: 96,
    itens: [
      { tipo: 'servico', descricao: 'Corte de grama', valor: 124.8, fator: 1.3 },
      { tipo: 'deslocamento', descricao: 'Deslocamento', valor: 20 },
    ],
    subtotal: 144.8,
    valorMinimoAplicado: false,
    total: 144.8,
  },
  contato: { telefone: '(51) 99999-0000', pix: 'cris@pix.com' },
  data: 1_800_000_000_000,
});
const hashDe = (link) => link.slice(link.indexOf('#'));

describe('link do cliente', () => {
  it('ida e volta: o que sai no link é o que o cliente vê (com acentos)', () => {
    const link = criarLinkDoCliente(BASE, orcamento);
    assert.ok(link.startsWith(`${BASE}#ver=`));
    assert.doesNotMatch(link.split('#ver=')[1], /[+/=]/, 'seguro dentro de link');
    assert.deepEqual(lerLinkDoCliente(hashDe(link)), orcamento);
  });

  it('ignora o # que já estiver no endereço base', () => {
    assert.equal(criarLinkDoCliente(`${BASE}#outra-coisa`, orcamento).split('#').length, 2);
  });

  it('link quebrado, adulterado ou de outra versão vira null', () => {
    for (const hash of ['', '#ver=', '#ver=@@@', '#ver=bm9wZQ', '#outro', `#ver=${btoa('{"v":2,"i":[]}')}`]) {
      assert.equal(lerLinkDoCliente(hash), null, hash);
    }
  });

  it('dados de fora são limitados: texto enorme, valores negativos, itens demais, código com símbolos', () => {
    const json = JSON.stringify({
      v: 1,
      c: '<b>x</b>ABC',
      n: 'N'.repeat(500),
      t: -5,
      a: 'muito',
      i: Array.from({ length: 50 }, () => ['Item', Number.NaN]),
    });
    const lido = lerLinkDoCliente(`#ver=${btoa(json)}`);
    assert.equal(lido.codigo, 'BXBABC');
    assert.equal(lido.cliente.length, 120);
    assert.equal(lido.total, 0);
    assert.equal(lido.area, 0);
    assert.equal(lido.itens.length, 20);
    assert.ok(lido.itens.every((item) => item.valor === 0));
  });
});

describe('item "a combinar" no link', () => {
  it('a marcação vai e volta pelo link', () => {
    const comMaterial = criarOrcamentoDoCliente({
      codigo: 'X1',
      cliente: '',
      endereco: '',
      resultado: {
        areaTotal: 0,
        itens: [{ tipo: 'material', descricao: 'Moréia (3 mudas)', valor: 0, aCombinar: true }],
        subtotal: 0,
        valorMinimoAplicado: false,
        total: 80,
      },
      contato: { telefone: '', pix: '' },
      data: 0,
    });
    const lido = lerLinkDoCliente(hashDe(criarLinkDoCliente(BASE, comMaterial)));
    assert.equal(lido.itens[0].aCombinar, true);
  });
});

describe('telefoneParaWhatsApp', () => {
  it('põe o 55 e tira a formatação', () => {
    assert.equal(telefoneParaWhatsApp('(51) 99999-0000'), '5551999990000');
    assert.equal(telefoneParaWhatsApp('51 3333-4444'), '555133334444');
    assert.equal(telefoneParaWhatsApp('+55 51 99999-0000'), '5551999990000');
  });

  it('número que não parece telefone vira vazio', () => {
    for (const valor of ['', '123', 'abc', '99999-0000']) assert.equal(telefoneParaWhatsApp(valor), '', valor);
  });
});

describe('criarLinkDeResposta', () => {
  it('aprovar manda pro WhatsApp do Cristiano com o código e o valor', () => {
    const link = criarLinkDeResposta(orcamento, 'aprovar');
    assert.ok(link.startsWith('https://wa.me/5551999990000?text='));
    const texto = decodeURIComponent(link.split('text=')[1]).replace(/\u00a0/g, ' ');
    assert.equal(texto, 'Olá! Aprovo o orçamento ABC123 (R$ 144,80) da Cristiano Jardinagens.');
  });

  it('sem telefone, o WhatsApp pede o contato', () => {
    assert.ok(criarLinkDeResposta({ ...orcamento, telefone: '' }, 'duvida').startsWith('https://wa.me/?text='));
  });
});
