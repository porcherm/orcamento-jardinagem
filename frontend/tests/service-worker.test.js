/**
 * Garante que o service worker guarda todos os arquivos do app. A lista não é escrita à mão:
 * scripts/arquivos-do-app.js monta a partir das pastas, então arquivo novo entra sozinho.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { listarArquivosDoApp, preencherArquivos } from '../../scripts/arquivos-do-app.js';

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

describe('lista de arquivos do app', () => {
  it('traz tudo o que há em src/, css/, icons/ e img/, mais a página e o manifest', async () => {
    const lista = await listarArquivosDoApp(RAIZ);
    const pastas = ['src', 'css', 'icons', 'img'].map((pasta) => listarArquivos(join(RAIZ, pasta)));
    const emDisco = (await Promise.all(pastas)).flat().map((arquivo) => relative(RAIZ, arquivo).replaceAll('\\', '/'));

    const faltando = emDisco.filter((arquivo) => !lista.includes(arquivo));
    assert.deepEqual(faltando, [], 'Arquivos do disco que ficaram fora da lista');
    assert.ok(lista.includes('index.html') && lista.includes('manifest.webmanifest'));
    assert.ok(!lista.includes('sw.js'), 'o sw.js é escrito à parte, com a versão do cache');
  });

  it('todo arquivo listado existe, sem repetir e sem "./" no começo', async () => {
    const lista = await listarArquivosDoApp(RAIZ);
    assert.equal(new Set(lista).size, lista.length);
    assert.ok(lista.every((caminho) => !caminho.startsWith('./') && !caminho.includes('\\')));
    await Promise.all(lista.map((caminho) => readFile(join(RAIZ, caminho))));
  });
});

describe('service worker', () => {
  it('a lista do sw.js é preenchida na publicação: o arquivo do repositório não tem lista escrita à mão', async () => {
    const sw = await readFile(join(RAIZ, 'sw.js'), 'utf8');
    assert.match(sw, /const ARQUIVOS = \[\];/);
  });

  it('preencherArquivos escreve a raiz e os arquivos, e mantém o resto do sw.js', async () => {
    const sw = await readFile(join(RAIZ, 'sw.js'), 'utf8');
    const pronto = preencherArquivos(sw, ['index.html', 'src/main.js']);
    assert.match(pronto, /const ARQUIVOS = \[\n {2}'\.\/',\n {2}'\.\/index\.html',\n {2}'\.\/src\/main\.js',\n\];/);
    assert.ok(pronto.includes('const ARQUIVOS_DE_FORA'), 'não apaga o que vem depois');
    // Preencher de novo troca a lista em vez de acumular.
    assert.equal(preencherArquivos(pronto, ['index.html', 'src/main.js']), pronto);
  });

  it('guarda as bibliotecas de fora na mesma versão que o app carrega (Firebase e jsPDF)', async () => {
    const [sw, firebase, pdf] = await Promise.all(
      ['sw.js', 'src/infra/firebase.js', 'src/ui/pdf.js'].map((arquivo) => readFile(join(RAIZ, arquivo), 'utf8')),
    );
    const versaoDaFirebase = firebase.match(/firebasejs\/([\d.]+)'/)?.[1];
    const versaoDoJspdf = pdf.match(/jspdf@([\d.]+)\//)?.[1];
    assert.ok(versaoDaFirebase && versaoDoJspdf, 'achou as versões nos arquivos do app');
    const doSw = (padrao) => [...sw.matchAll(padrao)].map(([, versao]) => versao);
    assert.deepEqual(new Set(doSw(/firebasejs\/([\d.]+)\//g)), new Set([versaoDaFirebase]));
    assert.deepEqual(new Set(doSw(/jspdf@([\d.]+)\//g)), new Set([versaoDoJspdf]));
  });

  it('nunca mistura versões: instala sem cache HTTP e busca os arquivos do app na rede primeiro', async () => {
    const sw = await readFile(join(RAIZ, 'sw.js'), 'utf8');
    assert.match(sw, /cache: 'reload'/, 'a instalação ignora o cache HTTP');
    assert.match(sw, /doProprioApp \? redePrimeiro/, 'arquivos do app vêm da rede primeiro');
  });
});
