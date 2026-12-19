/**
 * Quais arquivos fazem parte do app: tudo o que está em css/, icons/, img/ e src/, mais a página e o manifest.
 * É a fonte única da lista que o service worker guarda para funcionar offline e do que vai para o _site/.
 * Arquivo novo nessas pastas entra sozinho: não existe lista para lembrar de atualizar.
 */
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

const PASTAS_DO_APP = ['css', 'icons', 'img', 'src'];
const ARQUIVOS_NA_RAIZ = ['index.html', 'manifest.webmanifest'];
const PADRAO_DA_LISTA = /const ARQUIVOS = \[[\s\S]*?\];/;
/** Lixo que o sistema cria nas pastas (principalmente no OneDrive e no Windows). */
const IGNORADOS = new Set(['Thumbs.db', 'desktop.ini']);

/** @param {string} pasta @returns {Promise<string[]>} caminhos completos; pasta que não existe não tem arquivo */
async function listarPasta(pasta) {
  const entradas = await readdir(pasta, { withFileTypes: true }).catch(() => []);
  const arquivos = await Promise.all(
    entradas
      .filter((entrada) => !entrada.name.startsWith('.') && !IGNORADOS.has(entrada.name))
      .map((entrada) => {
        const caminho = join(pasta, entrada.name);
        return entrada.isDirectory() ? listarPasta(caminho) : [caminho];
      }),
  );
  return arquivos.flat();
}

/**
 * @param {string} pastaDoApp  a pasta frontend/
 * @returns {Promise<string[]>} caminhos relativos com "/", sem o "./" e em ordem (ex.: "src/main.js")
 */
export async function listarArquivosDoApp(pastaDoApp) {
  const dasPastas = await Promise.all(PASTAS_DO_APP.map((pasta) => listarPasta(join(pastaDoApp, pasta))));
  const prefixo = join(pastaDoApp, '/');
  const relativos = dasPastas.flat().map((caminho) => caminho.slice(prefixo.length).replaceAll('\\', '/'));
  return [...ARQUIVOS_NA_RAIZ, ...relativos].sort();
}

/**
 * Escreve a lista dentro do sw.js (no lugar de `const ARQUIVOS = [...]`).
 * @param {string} conteudoDoSw
 * @param {string[]} arquivos  de listarArquivosDoApp
 * @returns {string}
 */
export function preencherArquivos(conteudoDoSw, arquivos) {
  if (!PADRAO_DA_LISTA.test(conteudoDoSw)) throw new Error('Não encontrei a lista ARQUIVOS no sw.js');
  const linhas = ['./', ...arquivos.map((arquivo) => `./${arquivo}`)].map((arquivo) => `  '${arquivo}',`);
  return conteudoDoSw.replace(PADRAO_DA_LISTA, () => `const ARQUIVOS = [\n${linhas.join('\n')}\n];`);
}
