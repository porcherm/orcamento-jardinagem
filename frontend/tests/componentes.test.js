import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as Componentes from '../src/ui/componentes.js';
import { escaparHtml } from '../src/ui/html.js';
import { gerarSvgDoTerreno } from '../src/ui/desenho-terreno.js';
import { criarConfigPadrao } from '../src/domain/precos.js';
import * as Pedido from '../src/app/pedido.js';

const TEXTO_MALICIOSO = '<img src=x onerror=alert(1)>';

describe('escaparHtml', () => {
  it('escapa os caracteres perigosos', () => {
    assert.equal(escaparHtml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
    assert.equal(escaparHtml(null), '');
  });
});

describe('segurança: texto digitado nunca vira HTML', () => {
  it('nome de serviço na lista e na tabela de preços', () => {
    const config = criarConfigPadrao();
    config.servicos[0].nome = TEXTO_MALICIOSO;
    const pedido = Pedido.criarPedidoVazio();
    assert.doesNotMatch(Componentes.renderizarServicos(config, pedido), /<img/);
    assert.doesNotMatch(Componentes.renderizarTabelaDePrecos(config), /<img/);
  });

  it('cliente no histórico', () => {
    const html = Componentes.renderizarHistorico(
      [{ id: 'a', cliente: TEXTO_MALICIOSO, endereco: '', salvoEm: 0, areaTotal: 1, total: 1, resumoDosServicos: '' }],
      { idAtual: null, existeAlgumSalvo: true },
    );
    assert.doesNotMatch(html, /<img/);
  });

  it('medida digitada no campo', () => {
    const pedido = Pedido.alterarMedida(Pedido.criarPedidoVazio(), 0, 0, '"><script>');
    assert.doesNotMatch(Componentes.renderizarPartes(pedido), /<script>/);
  });
});

describe('renderizarPartes', () => {
  it('mostra um campo por medida e o botão remover só com mais de uma parte', () => {
    const uma = Componentes.renderizarPartes(Pedido.criarPedidoVazio());
    assert.equal(uma.match(/data-posicao=/g).length, 2);
    assert.doesNotMatch(uma, /remover-parte/);

    const duas = Componentes.renderizarPartes(Pedido.adicionarParte(Pedido.criarPedidoVazio()));
    assert.equal(duas.match(/data-acao="remover-parte"/g).length, 2);
  });
});

describe('campos de número', () => {
  // type="number" faz o Chrome apagar a vírgula: "12,5" virava 125.
  it('medidas e preços usam campo de texto com teclado numérico', () => {
    const partes = Componentes.renderizarPartes(Pedido.criarPedidoVazio());
    const precos = Componentes.renderizarTabelaDePrecos(criarConfigPadrao());
    for (const html of [partes, precos]) {
      assert.doesNotMatch(html, /type="number"/);
      assert.match(html, /inputmode="decimal"/);
    }
  });

  it('preço aparece com vírgula no campo', () => {
    assert.match(Componentes.renderizarTabelaDePrecos(criarConfigPadrao()), /value="1,5"/); // roçada R$ 1,50
  });
});

describe('renderizarServicos', () => {
  it('campo de quantidade aparece só para serviço por planta marcado', () => {
    const config = criarConfigPadrao();
    const semPoda = Componentes.renderizarServicos(config, Pedido.criarPedidoVazio());
    assert.doesNotMatch(semPoda, /data-quantidade/);

    const comPoda = Componentes.renderizarServicos(
      config,
      Pedido.alternarServico(Pedido.criarPedidoVazio(), 'poda', true),
    );
    assert.match(comPoda, /data-quantidade="poda"/);
    assert.equal(comPoda.match(/data-ajustar-quantidade="poda"/g).length, 2, 'botões − e +');
  });
});

describe('renderizarHistorico', () => {
  it('mensagem certa para lista vazia e busca sem resultado', () => {
    assert.match(
      Componentes.renderizarHistorico([], { idAtual: null, existeAlgumSalvo: false }),
      /Nenhum orçamento salvo/,
    );
    assert.match(
      Componentes.renderizarHistorico([], { idAtual: null, existeAlgumSalvo: true }),
      /Nenhum orçamento encontrado/,
    );
  });

  it('destaca o orçamento aberto', () => {
    const html = Componentes.renderizarHistorico(
      [{ id: 'a', cliente: 'Ana', endereco: '', salvoEm: 0, areaTotal: 1, total: 1, resumoDosServicos: '' }],
      { idAtual: 'a', existeAlgumSalvo: true },
    );
    assert.match(html, /class="cur"/);
  });
});

describe('renderizarDetalhamento', () => {
  it('pede um serviço quando nenhum foi marcado', () => {
    const html = Componentes.renderizarDetalhamento({ itens: [], total: 0 });
    assert.match(html, /Escolha pelo menos um serviço/);
  });

  it('mostra o fator de dificuldade quando maior que 1', () => {
    const html = Componentes.renderizarDetalhamento({
      itens: [{ tipo: 'servico', descricao: 'Corte', valor: 10, fator: 1.3 }],
    });
    assert.match(html, /Corte \(×1,3\)/);
  });
});

describe('gerarSvgDoTerreno', () => {
  const tela = { largura: 400, altura: 260, titulo: 'Parte 1 de 1' };

  it('pede as medidas quando falta alguma', () => {
    assert.match(gerarSvgDoTerreno({ forma: 'retangulo', medidas: [10] }, tela), /Digite as medidas/);
  });

  for (const [forma, medidas, elemento] of [
    ['retangulo', [12, 8], '<rect'],
    ['triangulo', [10, 6], '<polygon'],
    ['trapezio', [10, 6, 5], '<polygon'],
    ['circulo', [8], '<circle'],
  ]) {
    it(`desenha ${forma}`, () => {
      const svg = gerarSvgDoTerreno({ forma, medidas }, tela);
      assert.ok(svg.includes(elemento));
      assert.doesNotMatch(svg, /NaN|undefined/);
    });
  }
});
