/**
 * Servidor local sem dependências, para desenvolvimento e para os testes de ponta a ponta.
 * Uso: npm start  →  http://localhost:5173
 * (Módulos JS não funcionam abrindo o index.html direto pelo explorador de arquivos.)
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ_DO_PROJETO = resolve(import.meta.dirname, '..');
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
 * @param {string} [pasta] pasta servida (padrão: a raiz do projeto)
 * @returns {import('node:http').Server}
 */
export function criarServidor(pasta = RAIZ_DO_PROJETO) {
  const raiz = resolve(pasta);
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
      const conteudo = await readFile(arquivo);
      resposta.writeHead(200, { 'Content-Type': TIPOS[extname(arquivo)] ?? 'application/octet-stream' });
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
