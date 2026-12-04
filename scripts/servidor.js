/**
 * Servidor local sem dependências, só para desenvolvimento.
 * Uso: npm start  →  http://localhost:5173
 * (Módulos JS não funcionam abrindo o index.html direto pelo explorador de arquivos.)
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const PORTA = Number(process.env.PORT) || 5173;
const RAIZ = resolve(import.meta.dirname, '..');
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

createServer(async (requisicao, resposta) => {
  const caminho = decodeURIComponent(new URL(requisicao.url, 'http://localhost').pathname);
  const arquivo = normalize(join(RAIZ, caminho.endsWith('/') ? `${caminho}index.html` : caminho));

  if (!arquivo.startsWith(RAIZ)) {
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
}).listen(PORTA, () => {
  console.log(`App rodando em http://localhost:${PORTA}`);
});
