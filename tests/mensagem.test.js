import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { criarLinkDoWhatsApp, montarMensagem } from '../src/domain/mensagem.js';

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
  const data = new Date(2026, 11, 5, 12).getTime();
  const montar = (extra = {}) =>
    normalizarEspacos(montarMensagem({ cliente: '', endereco: '', resultado, contato: semContato, data, ...extra }));

  it('monta o orçamento completo, com o valor de cada item', () => {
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
        '*Corte de grama* (96 m²): R$ 124,80',
        '*Podas (2 plantas)*: R$ 60,00',
        'Deslocamento: R$ 20,00',
        '',
        '*Total: R$ 204,80*',
        '',
        'Válido até 12/12.',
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

  it('a validade passa para o mês e o ano seguintes', () => {
    assert.match(montar({ data: new Date(2026, 11, 28, 12).getTime() }), /Válido até 04\/01\./);
  });

  it('avisa quando o total é o valor mínimo', () => {
    const minimo = { ...resultado, valorMinimoAplicado: true, total: 250 };
    assert.match(montar({ resultado: minimo }), /Inclui o valor mínimo de serviço\n\*Total: R\$ 250,00\*/);
  });

  it('sem serviço por m², a área vai numa linha própria', () => {
    const soPodas = { ...resultado, itens: [resultado.itens[1]] };
    assert.match(montar({ resultado: soPodas }), /Área: 96 m²\n\n\*Serviços:\*\n\*Podas/);
  });

  it('sem nada a cobrar mostra um traço, sem validade nem pedido de aprovação', () => {
    const vazio = { ...resultado, itens: [], total: 0, areaTotal: 0 };
    const mensagem = montar({ resultado: vazio });
    assert.match(mensagem, /Serviço: —/);
    assert.doesNotMatch(mensagem, /Válido até|APROVADO/);
  });
});

describe('criarLinkDoWhatsApp', () => {
  it('codifica o texto na URL', () => {
    assert.equal(criarLinkDoWhatsApp('Olá & tchau'), 'https://wa.me/?text=Ol%C3%A1%20%26%20tchau');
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
