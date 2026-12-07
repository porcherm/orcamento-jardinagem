/**
 * Monta a pasta _site/ que vai para o GitHub Pages.
 *
 * - Copia só os arquivos do app (a lista ARQUIVOS do sw.js é a fonte da verdade).
 * - Carimba uma versão nova no cache do service worker, para os celulares
 *   baixarem a atualização sem ninguém precisar lembrar de mudar à mão.
 *
 * Uso: node scripts/gerar-site.js [versao]
 * (no GitHub Actions a versão é o hash curto do commit)
 */
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(import.meta.dirname, '..');
const APP = join(RAIZ, 'frontend');
const SAIDA = join(RAIZ, '_site');
const PADRAO_DA_VERSAO = /const VERSAO_DO_CACHE = '[^']*';/;

/**
 * @param {string} conteudoDoSw
 * @returns {string[]} caminhos relativos, sem o "./" (ex.: "src/main.js")
 */
export function listarArquivosDoApp(conteudoDoSw) {
  const lista = conteudoDoSw.match(/const ARQUIVOS = \[([\s\S]*?)\];/);
  if (!lista) throw new Error('Não encontrei a lista ARQUIVOS no sw.js');
  return [...lista[1].matchAll(/'\.\/([^']*)'/g)].map(([, caminho]) => caminho).filter(Boolean);
}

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
  await rm(SAIDA, { recursive: true, force: true });

  for (const caminho of listarArquivosDoApp(sw)) {
    await mkdir(dirname(join(SAIDA, caminho)), { recursive: true });
    await cp(join(APP, caminho), join(SAIDA, caminho));
  }
  await writeFile(join(SAIDA, 'sw.js'), carimbarVersao(sw, versao));

  console.log(`Site gerado em _site/ (cache orcamento-${versao})`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await gerarSite(process.argv[2] ?? `local-${Date.now()}`);
}
