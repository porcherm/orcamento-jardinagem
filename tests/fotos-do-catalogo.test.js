import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { criarCatalogoPadrao } from '../src/domain/catalogo.js';
import { FOTOS_DO_CATALOGO, caminhoDaFoto } from '../src/ui/fotos-do-catalogo.js';
import { renderizarCatalogoNoOrcamento, renderizarCreditosDasFotos } from '../src/ui/componentes-catalogo.js';

const RAIZ = resolve(import.meta.dirname, '..');
const catalogo = criarCatalogoPadrao();
// Acabamentos sem foto livre: o item aparece só com o nome.
const SEM_FOTO = new Set(['limitador-de-grama', 'manta-bidim', 'pisante']);
const comFoto = catalogo.filter((item) => !SEM_FOTO.has(item.id));

describe('fotos do catálogo', () => {
  it('todo item do catálogo (fora os acabamentos) tem foto, e o arquivo existe e é um JPEG', async () => {
    for (const item of comFoto) {
      const caminho = caminhoDaFoto(item.id);
      assert.ok(caminho, `sem foto: ${item.id}`);
      const bytes = await readFile(join(RAIZ, caminho));
      assert.deepEqual([...bytes.subarray(0, 3)], [0xff, 0xd8, 0xff], `não é JPEG: ${caminho}`);
    }
  });

  it('não sobra foto de item que não existe mais', () => {
    const ids = new Set(catalogo.map((item) => item.id));
    assert.deepEqual(
      Object.keys(FOTOS_DO_CATALOGO).filter((id) => !ids.has(id)),
      [],
    );
  });

  it('toda foto tem licença e link para a página de origem', () => {
    for (const [id, { licenca, fonte }] of Object.entries(FOTOS_DO_CATALOGO)) {
      assert.ok(licenca, `sem licença: ${id}`);
      assert.match(fonte, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, id);
    }
  });

  it('licença que exige crédito (CC BY / CC BY-SA) sempre tem autor', () => {
    for (const [id, { autor, licenca }] of Object.entries(FOTOS_DO_CATALOGO)) {
      if (/^CC BY/.test(licenca)) assert.ok(autor, `sem autor: ${id}`);
    }
  });

  it('item sem foto não quebra', () => {
    assert.equal(caminhoDaFoto('item-inventado'), null);
    assert.equal(caminhoDaFoto('toString'), null);
  });
});

describe('fotos na tela', () => {
  it('cada item do passo Plantas mostra a sua foto', () => {
    const html = renderizarCatalogoNoOrcamento(catalogo, {}, { busca: '', abertas: new Set() });
    assert.equal(html.match(/<img class="foto"/g)?.length, comFoto.length);
    assert.match(html, /src="img\/catalogo\/moreia\.jpg"/);
  });

  it('créditos listam cada foto com autor e licença', () => {
    const html = renderizarCreditosDasFotos(catalogo);
    assert.equal(html.match(/<li>/g)?.length, comFoto.length);
    assert.match(html, /Moréia: Sanjay Acharya, CC BY-SA 4\.0/);
    assert.match(html, /rel="noopener"/);
  });
});
