/**
 * Servidor local (npm start e testes e2e): não pode servir nada fora da pasta do projeto
 * e não pode travar com endereço malformado.
 */
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criarServidor } from '../../scripts/servidor.js';

let base = '';
let servidor;
let porta = 0;

/** GET cru (sem normalizar o caminho, como um atacante faria). */
function buscar(caminho) {
  return new Promise((resolver, rejeitar) => {
    const req = request({ port: porta, path: caminho, timeout: 3000 }, (resposta) => {
      let corpo = '';
      resposta.on('data', (pedaco) => (corpo += pedaco));
      resposta.on('end', () =>
        resolver({ status: resposta.statusCode, tipo: resposta.headers['content-type'], corpo }),
      );
    });
    req.on('timeout', () => req.destroy(new Error(`sem resposta para ${caminho}`)));
    req.on('error', rejeitar);
    req.end();
  });
}

before(async () => {
  base = await mkdtemp(join(tmpdir(), 'servidor-'));
  await mkdir(join(base, 'app'));
  await mkdir(join(base, 'app-segredo'));
  await writeFile(join(base, 'app', 'index.html'), 'oi');
  await writeFile(join(base, 'app', 'icone.ico'), 'ico');
  await writeFile(join(base, 'app-segredo', 'senha.txt'), 'SEGREDO');
  servidor = criarServidor(join(base, 'app'));
  await new Promise((pronto) => servidor.listen(0, () => pronto(undefined)));
  porta = servidor.address().port;
});

after(async () => {
  servidor?.close();
  await rm(base, { recursive: true, force: true });
});

describe('servidor local', () => {
  it('serve a página e o tipo certo de cada arquivo', async () => {
    assert.deepEqual(await buscar('/'), { status: 200, tipo: 'text/html; charset=utf-8', corpo: 'oi' });
    assert.equal((await buscar('/icone.ico')).tipo, 'image/x-icon');
    assert.equal((await buscar('/nao-existe.js')).status, 404);
  });

  it('não entrega arquivos de fora da pasta, nem de pasta com nome parecido', async () => {
    for (const caminho of [
      '/../app-segredo/senha.txt',
      '/..%2fapp-segredo/senha.txt',
      '/%2e%2e/app-segredo/senha.txt',
    ]) {
      const resposta = await buscar(caminho);
      assert.notEqual(resposta.corpo, 'SEGREDO', caminho);
      assert.ok([403, 404].includes(resposta.status), `${caminho} → ${resposta.status}`);
    }
  });

  it('responde 400 a endereço malformado e continua funcionando', async () => {
    assert.equal((await buscar('/%E0%A4%A')).status, 400);
    assert.equal((await buscar('/')).status, 200);
  });
});
