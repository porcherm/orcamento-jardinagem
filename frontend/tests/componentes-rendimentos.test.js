import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renderizarListaDeRendimentos, renderizarResumo } from '../src/ui/componentes-rendimentos.js';

const registro = (mudancas) => ({
  id: 'orc-1',
  cliente: 'Ana',
  total: 150,
  status: 'feito',
  datas: { feito: new Date(2026, 11, 4).getTime() },
  ...mudancas,
});

describe('renderizarListaDeRendimentos', () => {
  it('mensagem de lista vazia para cada lista', () => {
    assert.match(renderizarListaDeRendimentos([], 'a-receber'), /Nada a receber/);
    assert.match(renderizarListaDeRendimentos([], 'recebidos'), /Nenhum pagamento neste mês/);
  });

  it('a receber mostra a situação com a data e o botão do próximo passo', () => {
    const html = renderizarListaDeRendimentos([registro()], 'a-receber');
    assert.match(html, /Feito em 04\/12/);
    assert.match(html, /data-status="pago">Recebi o pagamento</);
  });

  it('recebidos não têm botão de ação', () => {
    const html = renderizarListaDeRendimentos([registro({ status: 'pago', datas: { pago: 0 } })], 'recebidos');
    assert.doesNotMatch(html, /data-acao/);
  });

  it('nome do cliente nunca vira HTML', () => {
    const html = renderizarListaDeRendimentos([registro({ cliente: '<img src=x onerror=alert(1)>' })], 'a-receber');
    assert.doesNotMatch(html, /<img/);
  });
});

describe('renderizarResumo', () => {
  it('mostra o mês com inicial maiúscula e os quatro números', () => {
    const soma = { quantidade: 1, valor: 10 };
    const html = renderizarResumo(
      { orcado: soma, aprovado: soma, recebido: soma, aReceber: soma, taxaDeAprovacao: 50 },
      { ano: 2026, mes: 11 },
    );
    assert.match(html, /Dezembro de 2026/);
    assert.equal(html.match(/<dt>/g).length, 4);
    assert.match(html, /50% aprovados/);
  });
});
