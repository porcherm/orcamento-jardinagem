import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { criarArmazenamento } from '../src/infra/armazenamento.js';

/** Imitação simples do localStorage para os testes. */
function criarStorageFalso() {
  const dados = new Map();
  return {
    dados,
    getItem: (chave) => (dados.has(chave) ? dados.get(chave) : null),
    setItem: (chave, valor) => dados.set(chave, String(valor)),
  };
}

describe('criarArmazenamento', () => {
  it('grava e lê de volta', () => {
    const armazenamento = criarArmazenamento(criarStorageFalso());
    assert.equal(armazenamento.gravar('teste', { a: 1 }), true);
    assert.deepEqual(armazenamento.ler('teste', null), { a: 1 });
  });

  it('usa um prefixo para não misturar com outros apps', () => {
    const storage = criarStorageFalso();
    criarArmazenamento(storage).gravar('historico', []);
    assert.deepEqual([...storage.dados.keys()], ['orcamento-jardinagem:historico']);
  });

  it('chave inexistente devolve o padrão', () => {
    assert.equal(criarArmazenamento(criarStorageFalso()).ler('nada', 'padrao'), 'padrao');
  });

  it('JSON corrompido devolve o padrão', () => {
    const storage = criarStorageFalso();
    storage.setItem('orcamento-jardinagem:x', '{quebrado');
    assert.deepEqual(criarArmazenamento(storage).ler('x', []), []);
  });

  it('storage que dá erro (modo privado, cota cheia) não quebra o app', () => {
    const quebrado = {
      getItem() {
        throw new Error('bloqueado');
      },
      setItem() {
        throw new Error('cota cheia');
      },
    };
    const armazenamento = criarArmazenamento(quebrado);
    assert.equal(armazenamento.ler('x', 1), 1);
    assert.equal(armazenamento.gravar('x', 1), false);
  });

  it('funciona mesmo sem storage disponível', () => {
    const armazenamento = criarArmazenamento(null);
    assert.equal(armazenamento.ler('x', 'padrao'), 'padrao');
    assert.equal(armazenamento.gravar('x', 1), false);
  });
});
