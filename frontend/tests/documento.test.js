import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { limparParaPdf, montarDocumento } from '../src/domain/documento.js';

const resultado = {
  areaTotal: 96,
  itens: [
    { tipo: 'servico', descricao: 'Corte de grama', valor: 124.8 },
    { tipo: 'material', descricao: 'Pisante', valor: 0, aCombinar: true },
  ],
  subtotal: 124.8,
  valorMinimoAplicado: false,
  total: 124.8,
};
const montar = (extra = {}) =>
  montarDocumento({
    pedido: { cliente: 'Dona Lúcia 🌿', endereco: '' },
    resultado,
    contato: { telefone: '', pix: 'cris@pix.com' },
    codigo: 'ABC123',
    data: new Date(2026, 11, 7, 12).getTime(),
    link: '',
    ...extra,
  });
const semEspacoEspecial = (texto) => texto.replace(/ /g, ' ');

describe('documento do PDF', () => {
  it('leva cliente, itens, total, código e data', () => {
    const documento = montar();
    assert.deepEqual(documento.dados, [
      { rotulo: 'Cliente', valor: 'Dona Lúcia' },
      { rotulo: 'Área', valor: '96 m²' },
    ]);
    assert.equal(semEspacoEspecial(documento.itens[0].valor), 'R$ 124,80');
    assert.equal(documento.itens[1].valor, 'a combinar');
    assert.equal(semEspacoEspecial(documento.total), 'R$ 124,80');
    assert.equal(documento.data, '7 de dezembro de 2026');
    assert.equal(documento.nomeDoArquivo, 'orcamento-ABC123.pdf');
    assert.deepEqual(documento.pagamento, ['Pix: cris@pix.com']);
  });

  it('avisa quando foi cobrado o valor mínimo', () => {
    assert.equal(montar().observacao, '');
    assert.match(montar({ resultado: { ...resultado, valorMinimoAplicado: true } }).observacao, /mínimo/);
  });

  it('tira o que a fonte do PDF não desenha', () => {
    assert.equal(limparParaPdf(' João – “jardim” 🌳 '), 'João - "jardim"');
  });
});
