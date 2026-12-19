import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { carimbarVersao } from '../../scripts/gerar-site.js';
import { preencherArquivos } from '../../scripts/arquivos-do-app.js';

const SW_DE_EXEMPLO = `const VERSAO_DO_CACHE = 'orcamento-v2';
const ARQUIVOS = [];`;

describe('preencherArquivos', () => {
  it('erro claro se a lista sumir', () => {
    assert.throws(() => preencherArquivos('nada aqui', ['index.html']), /ARQUIVOS/);
  });

  it('aceita caracteres especiais nos nomes sem interpretá-los', () => {
    assert.match(preencherArquivos(SW_DE_EXEMPLO, ['img/a$&b.jpg']), /'\.\/img\/a\$&b\.jpg'/);
  });
});

describe('carimbarVersao', () => {
  it('troca a versão do cache', () => {
    assert.match(carimbarVersao(SW_DE_EXEMPLO, 'a1b2c3d'), /const VERSAO_DO_CACHE = 'orcamento-a1b2c3d';/);
  });

  it('recusa versões com caracteres estranhos', () => {
    assert.throws(() => carimbarVersao(SW_DE_EXEMPLO, "x'; alert(1); '"), /Versão inválida/);
  });

  it('erro claro se a constante sumir', () => {
    assert.throws(() => carimbarVersao('const outraCoisa = 1;', 'v1'), /VERSAO_DO_CACHE/);
  });
});
