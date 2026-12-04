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
  it('monta o orçamento completo', () => {
    const mensagem = normalizarEspacos(
      montarMensagem({
        cliente: ' Dona Lúcia ',
        endereco: 'Morada do Vale',
        resultado,
        contato: { telefone: '(51) 99999-0000', pix: 'cris@pix.com' },
      }),
    );
    assert.equal(
      mensagem,
      [
        '*Orçamento – Cristiano Jardinagens*',
        'Cliente: Dona Lúcia',
        'Local: Morada do Vale',
        'Área: 96 m²',
        'Serviço: Corte de grama, Podas (2 plantas)',
        'Deslocamento: R$ 20,00',
        '',
        '*Total: R$ 204,80*',
        '',
        'Pix: cris@pix.com',
        'Contato: (51) 99999-0000',
        '',
        'Qualquer dúvida, é só chamar!',
      ].join('\n'),
    );
  });

  it('omite linhas vazias (cliente, endereço, Pix, telefone)', () => {
    const mensagem = montarMensagem({ cliente: '', endereco: '  ', resultado, contato: semContato });
    assert.doesNotMatch(mensagem, /Cliente:|Local:|Pix:|Contato:/);
    assert.doesNotMatch(mensagem, /\n{3,}/, 'não deve sobrar linha em branco dupla');
  });

  it('sem serviço mostra um traço', () => {
    const vazio = { ...resultado, itens: [], total: 0, areaTotal: 0 };
    assert.match(montarMensagem({ cliente: '', endereco: '', resultado: vazio, contato: semContato }), /Serviço: —/);
  });
});

describe('criarLinkDoWhatsApp', () => {
  it('codifica o texto na URL', () => {
    assert.equal(criarLinkDoWhatsApp('Olá & tchau'), 'https://wa.me/?text=Ol%C3%A1%20%26%20tchau');
  });
});

describe('código e link do cliente na mensagem', () => {
  it('põe o código no título e o link antes da despedida', () => {
    const mensagem = montarMensagem({
      cliente: '',
      endereco: '',
      resultado,
      contato: semContato,
      codigo: 'ABC123',
      linkDoCliente: 'https://exemplo/#ver=xyz',
    });
    assert.match(mensagem, /^\*Orçamento – Cristiano Jardinagens\* \(ABC123\)/);
    assert.match(mensagem, /Ver e aprovar o orçamento:\nhttps:\/\/exemplo\/#ver=xyz\n\nQualquer dúvida/);
  });
});
