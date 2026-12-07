import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const RAIZ = resolve(import.meta.dirname, '..');

describe('manifest do app', () => {
  it('é JSON válido, com ícones "any" e "maskable" separados e que existem', async () => {
    const manifest = JSON.parse(await readFile(join(RAIZ, 'manifest.webmanifest'), 'utf8'));
    assert.ok(manifest.id && manifest.start_url && manifest.name);
    const propositos = manifest.icons.map((icone) => icone.purpose);
    assert.ok(propositos.includes('any') && propositos.includes('maskable'));
    assert.ok(
      propositos.every((proposito) => !proposito.includes(' ')),
      'sem "any maskable" junto',
    );
    assert.ok(manifest.icons.some((icone) => icone.sizes === '512x512'));
    await Promise.all(manifest.icons.map((icone) => readFile(join(RAIZ, icone.src))));
  });
});
