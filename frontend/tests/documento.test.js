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
    ...extra,
  });
const semEspacoEspecial = (texto) => texto.replace(/ /g, ' ');

describe('documento do PDF', () => {
  it('leva cliente, serviços, produtos, total, código e data', () => {
    const documento = montar();
    assert.deepEqual(documento.dados, [
      { rotulo: 'Cliente', valor: 'Dona Lúcia' },
      { rotulo: 'Área', valor: '96 m²' },
    ]);
    assert.deepEqual(documento.servicos, ['Corte de grama'], 'serviço sai sem valor');
    assert.deepEqual(documento.produtos, [{ descricao: 'Pisante', valor: 'a combinar' }]);
    assert.equal(semEspacoEspecial(documento.total), 'R$ 124,80');
    assert.equal(documento.data, '7 de dezembro de 2026');
    assert.equal(documento.nomeDoArquivo, 'orcamento-ABC123.pdf');
    assert.deepEqual(documento.pagamento, ['Pix: cris@pix.com']);
  });

  it('o frete vai na tabela de produtos, com valor', () => {
    const frete = { tipo: 'frete', descricao: 'Frete dos produtos', valor: 30 };
    const documento = montar({ resultado: { ...resultado, itens: [frete] } });
    assert.deepEqual(documento.servicos, []);
    assert.equal(semEspacoEspecial(documento.produtos[0].valor), 'R$ 30,00');
  });

  it('avisa quando foi cobrado o valor mínimo', () => {
    assert.equal(montar().observacao, '');
    assert.match(montar({ resultado: { ...resultado, valorMinimoAplicado: true } }).observacao, /mínimo/);
  });

  it('tira o que a fonte do PDF não desenha', () => {
    assert.equal(limparParaPdf(' João – “jardim” 🌳 '), 'João - "jardim"');
  });
});
