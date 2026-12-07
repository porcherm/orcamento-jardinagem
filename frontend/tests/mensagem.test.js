import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { montarMensagem } from '../src/domain/mensagem.js';

const resultado = {
  areaTotal: 96,
  itens: [
    { tipo: 'servico', descricao: 'Corte de grama', valor: 124.8, fator: 1.3 },
    { tipo: 'servico', descricao: 'Podas (2 plantas)', valor: 60 },
    { tipo: 'deslocamento', descricao: 'Deslocamento', valor: 20 },
  ],
  subtotal: 204.8,
  valorMinimoAplicado: false,
  total: 204.8,
};
const semContato = { telefone: '', pix: '' };
// Intl usa espaço não separável entre "R$" e o valor.
const normalizarEspacos = (texto) => texto.replace(/ /g, ' ');

describe('montarMensagem', () => {
  const montar = (extra = {}) =>
    normalizarEspacos(montarMensagem({ cliente: '', endereco: '', resultado, contato: semContato, ...extra }));

  it('monta o orçamento completo, com os serviços sem valor', () => {
    const mensagem = montar({
      cliente: ' Dona Lúcia ',
      endereco: 'Morada do Vale',
      contato: { telefone: '(51) 99999-0000', pix: 'cris@pix.com' },
    });
    assert.equal(
      mensagem,
      [
        'Olá, Dona Lúcia! 🌿',
        'Segue seu orçamento da *Cristiano Jardinagens*.',
        '',
        'Local: Morada do Vale',
        '',
        '*Serviços:*',
        '*Corte de grama* (96 m²)',
        '*Podas (2 plantas)*',
        'Deslocamento',
        '',
        '*Total: R$ 204,80*',
        '',
        'Pix: cris@pix.com',
        'Contato: (51) 99999-0000',
        '',
        'Se preferir, é só responder *APROVADO* aqui.',
        'Qualquer dúvida, estou à disposição!',
      ].join('\n'),
    );
  });

  it('sem nome saúda só com "Olá!" e omite linhas vazias', () => {
    const mensagem = montar({ endereco: '  ' });
    assert.match(mensagem, /^Olá! 🌿\n/);
    assert.doesNotMatch(mensagem, /Local:|Pix:|Contato:/);
    assert.doesNotMatch(mensagem, /\n{3,}/, 'não deve sobrar linha em branco dupla');
  });

  it('o frete aparece junto dos produtos, com valor', () => {
    const itens = [...resultado.itens, { tipo: 'frete', descricao: 'Frete dos produtos', valor: 30 }];
    assert.match(montar({ resultado: { ...resultado, itens } }), /\*Produtos:\*\nFrete dos produtos: R\$ 30,00/);
  });

  it('avisa quando o total é o valor mínimo', () => {
    const minimo = { ...resultado, valorMinimoAplicado: true, total: 250 };
    assert.match(montar({ resultado: minimo }), /Inclui o valor mínimo de serviço\n\*Total: R\$ 250,00\*/);
  });

  it('sem serviço por m², a área vai numa linha própria', () => {
    const soPodas = { ...resultado, itens: [resultado.itens[1]] };
    assert.match(montar({ resultado: soPodas }), /Área: 96 m²\n\n\*Serviços:\*\n\*Podas/);
  });

  it('sem nada a cobrar mostra um traço, sem pedido de aprovação', () => {
    const vazio = { ...resultado, itens: [], total: 0, areaTotal: 0 };
    const mensagem = montar({ resultado: vazio });
    assert.match(mensagem, /Serviço: —/);
    assert.doesNotMatch(mensagem, /APROVADO/);
  });
});

describe('código e link do cliente na mensagem', () => {
  it('põe o link antes da despedida e o código no fim', () => {
    const mensagem = montarMensagem({
      cliente: '',
      endereco: '',
      resultado,
      contato: semContato,
      codigo: 'ABC123',
      linkDoCliente: 'https://exemplo/#ver=xyz',
    });
    assert.match(mensagem, /👉 Toque para ver e aprovar:\nhttps:\/\/exemplo\/#ver=xyz\n\nSe preferir/);
    assert.match(mensagem, /\n\nOrçamento nº ABC123$/);
  });
});
