/**
 * Servidor local sem dependências, para desenvolvimento e para os testes de ponta a ponta.
 * Uso: npm start  →  http://localhost:5173
 * (Módulos JS não funcionam abrindo o index.html direto pelo explorador de arquivos.)
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listarArquivosDoApp, preencherArquivos } from './arquivos-do-app.js';

const RAIZ_DO_PROJETO = resolve(import.meta.dirname, '..');
const PASTA_DO_APP = join(RAIZ_DO_PROJETO, 'frontend');
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

/**
 * Cabeçalhos que o Firebase Hosting manda em todas as páginas (firebase.json), inclusive a política de
 * segurança (CSP). O servidor local manda os mesmos, para os testes e2e pegarem o que ela bloquear.
 * @returns {Promise<Record<string, string>>}
 */
async function lerCabecalhosDoHosting() {
  try {
    const { hosting } = JSON.parse(await readFile(join(RAIZ_DO_PROJETO, 'firebase.json'), 'utf8'));
    const paraTodas = (hosting.headers ?? []).filter((regra) => regra.source === '**');
    return Object.fromEntries(paraTodas.flatMap((regra) => regra.headers.map(({ key, value }) => [key, value])));
  } catch {
    return {};
  }
}

/** O sw.js do repositório tem a lista de arquivos vazia: aqui ela é preenchida, como na publicação. */
async function lerSwComArquivos(raiz, arquivo) {
  const conteudo = await readFile(arquivo, 'utf8');
  try {
    return preencherArquivos(conteudo, await listarArquivosDoApp(raiz));
  } catch {
    return conteudo;
  }
}

/**
 * @param {string} [pasta] pasta servida (padrão: frontend/)
 * @returns {import('node:http').Server}
 */
export function criarServidor(pasta = PASTA_DO_APP) {
  const raiz = resolve(pasta);
  const cabecalhosDoHosting = lerCabecalhosDoHosting();
  return createServer(async (requisicao, resposta) => {
    const caminho = decodificar(new URL(requisicao.url ?? '/', 'http://localhost').pathname);
    if (caminho === null) {
      resposta.writeHead(400).end('Endereço inválido');
      return;
    }
    const arquivo = normalize(join(raiz, caminho.endsWith('/') ? `${caminho}index.html` : caminho));

    // Com o separador no fim: "/app-segredo" não passa por estar "dentro" de "/app".
    if (arquivo !== raiz && !arquivo.startsWith(raiz + sep)) {
      resposta.writeHead(403).end();
      return;
    }
    try {
      const conteudo =
        arquivo === join(raiz, 'sw.js') ? await lerSwComArquivos(raiz, arquivo) : await readFile(arquivo);
      resposta.writeHead(200, {
        ...(await cabecalhosDoHosting),
        'Content-Type': TIPOS[extname(arquivo)] ?? 'application/octet-stream',
      });
      resposta.end(conteudo);
    } catch {
      resposta.writeHead(404).end('Não encontrado');
    }
  });
}

/** @param {string} texto @returns {string|null} null se a URL tiver um %XX inválido */
function decodificar(texto) {
  try {
    return decodeURIComponent(texto);
  } catch {
    return null;
  }
}

const executadoDiretamente = process.argv[1] === fileURLToPath(import.meta.url);
if (executadoDiretamente) {
  const porta = Number(process.env.PORT) || 5173;
  criarServidor().listen(porta, () => console.log(`App rodando em http://localhost:${porta}`));
}
