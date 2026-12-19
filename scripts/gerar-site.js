/**
 * Monta a pasta _site/ que vai para o Firebase Hosting.
 *
 * - Copia só os arquivos do app (a lista vem das pastas, ver scripts/arquivos-do-app.js).
 * - Escreve essa lista no service worker, para ele guardar tudo para funcionar offline.
 * - Carimba uma versão nova no cache do service worker, para os celulares
 *   baixarem a atualização sem ninguém precisar lembrar de mudar à mão.
 *
 * Uso: node scripts/gerar-site.js [versao]
 * (no GitHub Actions a versão é o hash curto do commit, que chega em VERSAO_DO_SITE)
 */
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listarArquivosDoApp, preencherArquivos } from './arquivos-do-app.js';

const RAIZ = resolve(import.meta.dirname, '..');
const APP = join(RAIZ, 'frontend');
const SAIDA = join(RAIZ, '_site');
const PADRAO_DA_VERSAO = /const VERSAO_DO_CACHE = '[^']*';/;

/**
 * @param {string} conteudoDoSw
 * @param {string} versao
 * @returns {string} sw.js com a versão do cache trocada
 */
export function carimbarVersao(conteudoDoSw, versao) {
  if (!PADRAO_DA_VERSAO.test(conteudoDoSw)) throw new Error('Não encontrei VERSAO_DO_CACHE no sw.js');
  if (!/^[\w.-]+$/.test(versao)) throw new Error(`Versão inválida: "${versao}"`);
  return conteudoDoSw.replace(PADRAO_DA_VERSAO, `const VERSAO_DO_CACHE = 'orcamento-${versao}';`);
}

async function gerarSite(versao) {
  const sw = await readFile(join(APP, 'sw.js'), 'utf8');
  const arquivos = await listarArquivosDoApp(APP);
  await rm(SAIDA, { recursive: true, force: true });

  for (const caminho of arquivos) {
    await mkdir(dirname(join(SAIDA, caminho)), { recursive: true });
    await cp(join(APP, caminho), join(SAIDA, caminho));
  }
  await writeFile(join(SAIDA, 'sw.js'), carimbarVersao(preencherArquivos(sw, arquivos), versao));

  console.log(`Site gerado em _site/ (cache orcamento-${versao}, ${arquivos.length} arquivos)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const versaoDoCommit = process.env.VERSAO_DO_SITE?.slice(0, 7);
  await gerarSite(process.argv[2] ?? versaoDoCommit ?? `local-${Date.now()}`);
}
