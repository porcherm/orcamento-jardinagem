/**
 * Servidor local sem dependências, para desenvolvimento e para os testes de ponta a ponta.
 * Uso: npm start  →  http://localhost:5173
 * (Módulos JS não funcionam abrindo o index.html direto pelo explorador de arquivos.)
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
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
};

/**
 * @param {string} [raiz] pasta servida (padrão: a raiz do projeto)
 * @returns {import('node:http').Server}
 */
export function criarServidor(raiz = RAIZ_DO_PROJETO) {
  return createServer(async (requisicao, resposta) => {
    const caminho = decodeURIComponent(new URL(requisicao.url ?? '/', 'http://localhost').pathname);
    const arquivo = normalize(join(raiz, caminho.endsWith('/') ? `${caminho}index.html` : caminho));

    if (!arquivo.startsWith(raiz)) {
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

const executadoDiretamente = process.argv[1] === fileURLToPath(import.meta.url);
if (executadoDiretamente) {
  const porta = Number(process.env.PORT) || 5173;
  criarServidor().listen(porta, () => console.log(`App rodando em http://localhost:${porta}`));
}
