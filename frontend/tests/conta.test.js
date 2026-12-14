import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { escolherConta, escolherVisitante, gravarPerfil, lerPerfil, prefixoDaConta } from '../src/infra/conta.js';

function memoria() {
  const dados = new Map();
  return {
    getItem: (chave) => dados.get(chave) ?? null,
    setItem: (chave, valor) => void dados.set(chave, valor),
  };
}

describe('dados separados por quem usa', () => {
  it('visitante tem espaço próprio e não vira dono do que já estava salvo', () => {
    const storage = memoria();
    assert.equal(escolherVisitante(storage), true);
    assert.equal(prefixoDaConta(storage), 'visitante:');
    assert.equal(escolherConta('cristiano', storage), true);
    assert.equal(prefixoDaConta(storage), '', 'o Cristiano fica com o que já estava no aparelho');
  });

  it('voltar do visitante para a conta pede recarregar, e repetir não', () => {
    const storage = memoria();
    assert.equal(escolherConta('cristiano', storage), false);
    assert.equal(escolherVisitante(storage), true);
    assert.equal(escolherVisitante(storage), false);
    assert.equal(escolherConta('cristiano', storage), true);
  });

  it('lembra o perfil até sair', () => {
    const storage = memoria();
    assert.equal(lerPerfil(storage), null);
    gravarPerfil('visitante', storage);
    assert.equal(lerPerfil(storage), 'visitante');
    gravarPerfil(null, storage);
    assert.equal(lerPerfil(storage), null);
  });
});
