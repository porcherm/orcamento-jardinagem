import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { carimbarVersao, listarArquivosDoApp } from '../../scripts/gerar-site.js';

const SW_DE_EXEMPLO = `const VERSAO_DO_CACHE = 'orcamento-v2';
const ARQUIVOS = [
  './',
  './index.html',
  './src/main.js',
];`;

describe('listarArquivosDoApp', () => {
  it('lê a lista ARQUIVOS do sw.js, sem a raiz "./"', () => {
    assert.deepEqual(listarArquivosDoApp(SW_DE_EXEMPLO), ['index.html', 'src/main.js']);
  });

  it('funciona com o sw.js de verdade', async () => {
    const sw = await readFile(join(resolve(import.meta.dirname, '..'), 'sw.js'), 'utf8');
    const arquivos = listarArquivosDoApp(sw);
    assert.ok(arquivos.includes('index.html'));
    assert.ok(arquivos.includes('src/main.js'));
  });

  it('erro claro se a lista sumir', () => {
    assert.throws(() => listarArquivosDoApp('nada aqui'), /ARQUIVOS/);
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
