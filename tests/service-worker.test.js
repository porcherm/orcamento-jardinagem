/**
 * Garante que o service worker guarda todos os arquivos do app.
 * Se esse teste falhar, adicione o arquivo novo na lista ARQUIVOS do sw.js
 * (senão ele não abre offline).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';

const RAIZ = resolve(import.meta.dirname, '..');

async function listarArquivos(pasta) {
  const entradas = await readdir(pasta, { withFileTypes: true });
  const arquivos = await Promise.all(
    entradas.map((entrada) => {
      const caminho = join(pasta, entrada.name);
      return entrada.isDirectory() ? listarArquivos(caminho) : [caminho];
    }),
  );
  return arquivos.flat();
}

describe('service worker', () => {
  it('lista todos os arquivos de src/, css/, icons/ e img/', async () => {
    const sw = await readFile(join(RAIZ, 'sw.js'), 'utf8');
    const pastas = ['src', 'css', 'icons', 'img'].map((pasta) => listarArquivos(join(RAIZ, pasta)));
    const arquivos = (await Promise.all(pastas))
      .flat()
      .map((arquivo) => `./${relative(RAIZ, arquivo).replaceAll('\\', '/')}`);

    const faltando = arquivos.filter((arquivo) => !sw.includes(`'${arquivo}'`));
    assert.deepEqual(faltando, [], 'Arquivos que faltam no ARQUIVOS do sw.js');
  });

  it('todo arquivo listado existe', async () => {
    const sw = await readFile(join(RAIZ, 'sw.js'), 'utf8');
    const listados = [...sw.matchAll(/'\.\/([^']+)'/g)].map(([, caminho]) => caminho);
    await Promise.all(listados.map((caminho) => readFile(join(RAIZ, caminho))));
  });

  it('nunca mistura versões: instala sem cache HTTP e busca os arquivos do app na rede primeiro', async () => {
    const sw = await readFile(join(RAIZ, 'sw.js'), 'utf8');
    assert.match(sw, /cache: 'reload'/, 'a instalação ignora o cache HTTP');
    assert.match(sw, /doProprioApp \? redePrimeiro/, 'arquivos do app vêm da rede primeiro');
  });
});
