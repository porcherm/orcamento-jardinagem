import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as Navegacao from '../src/app/navegacao.js';

const { ABAS, ULTIMO_PASSO } = Navegacao;

describe('navegação entre passos', () => {
  it('começa no primeiro passo da aba de orçamento', () => {
    assert.deepEqual(Navegacao.criarNavegacao(), { aba: ABAS.ORCAMENTO, passo: 0 });
  });

  it('avança e volta sem passar do primeiro nem do último passo', () => {
    let navegacao = Navegacao.criarNavegacao();
    navegacao = Navegacao.voltar(navegacao);
    assert.equal(navegacao.passo, 0);
    for (let i = 0; i < 10; i += 1) navegacao = Navegacao.avancar(navegacao);
    assert.equal(navegacao.passo, ULTIMO_PASSO);
  });

  it('ir para um passo leva de volta à aba de orçamento', () => {
    const nosSalvos = Navegacao.trocarAba(Navegacao.criarNavegacao(), ABAS.SALVOS);
    assert.deepEqual(Navegacao.irParaPasso(nosSalvos, 2), { aba: ABAS.ORCAMENTO, passo: 2 });
  });

  it('trocar de aba guarda o passo e ignora aba desconhecida', () => {
    const noPasso2 = Navegacao.irParaPasso(Navegacao.criarNavegacao(), 2);
    const nosPrecos = Navegacao.trocarAba(noPasso2, ABAS.PRECOS);
    assert.deepEqual(nosPrecos, { aba: ABAS.PRECOS, passo: 2 });
    assert.equal(Navegacao.trocarAba(nosPrecos, 'qualquer'), nosPrecos);
    assert.deepEqual(Navegacao.trocarAba(nosPrecos, ABAS.ORCAMENTO), { aba: ABAS.ORCAMENTO, passo: 2 });
  });

  it('não altera o estado original', () => {
    const original = Navegacao.criarNavegacao();
    Navegacao.avancar(original);
    assert.equal(original.passo, 0);
  });
});

describe('normalizarNavegacao', () => {
  it('dados estranhos voltam ao início', () => {
    const inicio = Navegacao.criarNavegacao();
    assert.deepEqual(Navegacao.normalizarNavegacao(null), inicio);
    assert.deepEqual(Navegacao.normalizarNavegacao('x'), inicio);
    assert.deepEqual(Navegacao.normalizarNavegacao({ aba: 'hackeado', passo: '2' }), inicio);
  });

  it('passo fora da faixa fica dentro dos limites', () => {
    assert.equal(Navegacao.normalizarNavegacao({ aba: ABAS.ORCAMENTO, passo: 99 }).passo, ULTIMO_PASSO);
    assert.equal(Navegacao.normalizarNavegacao({ aba: ABAS.ORCAMENTO, passo: -3 }).passo, 0);
    assert.equal(Navegacao.normalizarNavegacao({ aba: ABAS.ORCAMENTO, passo: 1.7 }).passo, 1);
  });

  it('mantém o que é válido', () => {
    assert.deepEqual(Navegacao.normalizarNavegacao({ aba: ABAS.SALVOS, passo: 3 }), { aba: ABAS.SALVOS, passo: 3 });
  });
});

describe('descreverNavegacao', () => {
  it('no primeiro passo não tem voltar, tem barra do total e o próximo é o serviço', () => {
    const tela = Navegacao.descreverNavegacao(Navegacao.criarNavegacao());
    assert.equal(tela.titulo, 'Terreno');
    assert.equal(tela.contagem, '1 de 5');
    assert.equal(tela.mostrarVoltar, false);
    assert.equal(tela.mostrarBarraDoTotal, true);
    assert.equal(tela.textoDoProximo, 'Próximo: Serviço');
  });

  it('no último passo some a barra do total e o título muda', () => {
    const tela = Navegacao.descreverNavegacao(Navegacao.irParaPasso(Navegacao.criarNavegacao(), ULTIMO_PASSO));
    assert.equal(tela.titulo, 'Orçamento pronto');
    assert.equal(tela.mostrarVoltar, true);
    assert.equal(tela.mostrarBarraDoTotal, false);
  });

  it('nas outras abas não mostra passos, voltar nem barra do total', () => {
    const tela = Navegacao.descreverNavegacao(Navegacao.trocarAba(Navegacao.criarNavegacao(), ABAS.SALVOS));
    assert.equal(tela.titulo, 'Orçamentos salvos');
    assert.equal(tela.contagem, '');
    assert.deepEqual([tela.mostrarPassos, tela.mostrarVoltar, tela.mostrarBarraDoTotal], [false, false, false]);
  });

  it('todo passo, menos o último, tem texto para o botão próximo', () => {
    Navegacao.PASSOS.slice(0, -1).forEach((passo) => assert.ok(passo.proximo, passo.id));
  });

  it('a aba Rendimentos tem título próprio e não mostra os passos', () => {
    const tela = Navegacao.descreverNavegacao(Navegacao.trocarAba(Navegacao.criarNavegacao(), ABAS.RENDIMENTOS));
    assert.equal(tela.titulo, 'Rendimentos');
    assert.equal(tela.mostrarPassos, false);
  });

  it('a aba Conta tem título próprio', () => {
    const tela = Navegacao.descreverNavegacao(Navegacao.trocarAba(Navegacao.criarNavegacao(), ABAS.CONTA));
    assert.equal(tela.titulo, 'Minha conta');
    assert.equal(tela.mostrarBarraDoTotal, false);
  });
});
