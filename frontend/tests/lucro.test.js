import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calcularOrcamento } from '../src/domain/orcamento.js';
import { criarConfigPadrao, mesclarComPadrao } from '../src/domain/precos.js';
import { criarRegistro } from '../src/domain/historico.js';
import { renderizarHistorico } from '../src/ui/componentes-salvos.js';
import { renderizarPrecosDoCatalogo } from '../src/ui/componentes-catalogo.js';
import * as Pedido from '../src/app/pedido.js';

/** Terreno de 10 m² com corte (R$ 1/m²), sem mínimo, para os números ficarem redondos. */
function montar({ materiais = {}, extras = {}, ajustar = () => {} } = {}) {
  const config = criarConfigPadrao();
  config.valorMinimo = 0;
  ajustar(config);
  const pedido = {
    ...Pedido.criarPedidoVazio(),
    partes: [{ forma: 'retangulo', medidas: ['10', '1'] }],
    servicosSelecionados: ['corte'],
    materiais,
    ...extras,
  };
  return { config, resultado: calcularOrcamento(pedido, config) };
}

const definir = (config, id, campos) =>
  Object.assign(
    config.catalogo.find((item) => item.id === id),
    campos,
  );

describe('lucro do orçamento', () => {
  it('serviço conta inteiro como lucro; sem produto, o lucro dos produtos é 0', () => {
    const { resultado } = montar();
    assert.deepEqual(resultado.lucro, { servicos: 10, produtos: 0, produtosSemCompra: 0 });
  });

  it('produto: quantidade × (venda − compra)', () => {
    const { resultado } = montar({
      materiais: { agapanto: 4 },
      ajustar: (config) => definir(config, 'agapanto', { preco: 15, custo: 9.5 }),
    });
    assert.equal(resultado.lucro.produtos, 22);
    assert.equal(resultado.total, 10 + 60);
  });

  it('produto sem preço de compra fica fora da conta e é contado para o aviso', () => {
    const { resultado } = montar({
      materiais: { agapanto: 2, hibisco: 1 },
      ajustar: (config) => {
        definir(config, 'agapanto', { preco: 15, custo: 10 });
        definir(config, 'hibisco', { preco: 20, custo: null });
      },
    });
    assert.deepEqual(resultado.lucro, { servicos: 10, produtos: 10, produtosSemCompra: 1 });
  });

  it('produto "a combinar" (sem preço de venda) não entra nem no aviso', () => {
    const { resultado } = montar({
      materiais: { agapanto: 3 },
      ajustar: (config) => definir(config, 'agapanto', { preco: null, custo: 10 }),
    });
    assert.deepEqual(resultado.lucro, { servicos: 10, produtos: 0, produtosSemCompra: 0 });
  });

  it('compra acima da venda dá lucro negativo', () => {
    const { resultado } = montar({
      materiais: { agapanto: 2 },
      ajustar: (config) => definir(config, 'agapanto', { preco: 10, custo: 12 }),
    });
    assert.equal(resultado.lucro.produtos, -4);
  });

  it('deslocamento, descarte, frete e valor mínimo ficam fora dos dois lucros', () => {
    const { resultado } = montar({
      extras: { deslocamento: 20, descarte: 15, frete: 8 },
      ajustar: (config) => (config.valorMinimo = 100),
    });
    assert.equal(resultado.total, 100);
    assert.deepEqual(resultado.lucro, { servicos: 10, produtos: 0, produtosSemCompra: 0 });
  });

  it('serviço "a combinar" por falta de medida não soma', () => {
    const { resultado } = montar({ extras: { partes: [{ forma: 'retangulo', medidas: [] }] } });
    assert.equal(resultado.lucro.servicos, 0);
  });
});

describe('preço de compra do catálogo', () => {
  it('começa vazio e volta ao salvar e reabrir; valor inválido vira vazio', () => {
    const config = criarConfigPadrao();
    assert.ok(config.catalogo.every((item) => item.custo === null));
    definir(config, 'agapanto', { custo: 7.5 });
    definir(config, 'hibisco', { custo: -3 });
    const volta = mesclarComPadrao(JSON.parse(JSON.stringify(config)));
    assert.equal(volta.catalogo.find((item) => item.id === 'agapanto')?.custo, 7.5);
    assert.equal(volta.catalogo.find((item) => item.id === 'hibisco')?.custo, null);
  });

  it('config antiga, sem custo salvo, abre sem custo', () => {
    const antiga = { catalogo: [{ id: 'agapanto', preco: 12 }] };
    const item = mesclarComPadrao(antiga).catalogo.find((outro) => outro.id === 'agapanto');
    assert.equal(item?.preco, 12);
    assert.equal(item?.custo, null);
  });

  it('a aba Preços mostra os campos de compra com o próprio atributo', () => {
    const catalogo = criarConfigPadrao().catalogo;
    catalogo[0].custo = 3.5;
    const html = renderizarPrecosDoCatalogo(catalogo, 'custo');
    assert.match(html, /data-custo-do-item="grama-esmeralda"/);
    assert.match(html, /value="3,5"/);
    assert.match(html, /Preço de compra de Grama-esmeralda/);
    assert.doesNotMatch(html, /data-preco-do-item/);
    assert.match(renderizarPrecosDoCatalogo(catalogo), /data-preco-do-item/);
  });
});

describe('lucro na aba Salvos', () => {
  const { resultado } = montar({
    materiais: { agapanto: 2, hibisco: 1 },
    ajustar: (config) => {
      definir(config, 'agapanto', { preco: 15, custo: 10 });
      definir(config, 'hibisco', { preco: 20, custo: null });
    },
  });
  const registro = criarRegistro({ id: 'orc-1', cliente: 'Ana', endereco: '' }, resultado, 1);

  it('o registro guarda o lucro da hora em que foi salvo', () => {
    assert.deepEqual(registro.lucro, resultado.lucro);
  });

  it('só aparece para o Cristiano, com aviso dos produtos sem compra', () => {
    const opcoes = { idAtual: null, existeAlgumSalvo: true };
    const dele = renderizarHistorico([registro], { ...opcoes, mostrarLucro: true });
    assert.match(dele, /Lucro serviços <strong>R\$\s10,00/);
    assert.match(dele, /Lucro produtos <strong>R\$\s10,00/);
    assert.match(dele, /1 produto sem preço de compra/);
    assert.doesNotMatch(renderizarHistorico([registro], opcoes), /Lucro/);
  });

  it('salvo antigo, sem lucro, não mostra nada nem quebra', () => {
    const antigo = { ...registro, lucro: undefined };
    const html = renderizarHistorico([antigo], { idAtual: null, existeAlgumSalvo: true, mostrarLucro: true });
    assert.doesNotMatch(html, /Lucro/);
  });
});
