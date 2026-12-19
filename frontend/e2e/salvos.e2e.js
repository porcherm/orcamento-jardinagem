/**
 * Testes de ponta a ponta: Depois de salvar: histórico, situação, rendimentos e agenda.
 * Abrem o app de verdade num Chromium (Playwright) e usam a tela como o usuário usaria.
 *
 * Rodar: npm run test:e2e
 * (na primeira vez: npx playwright install chromium)
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  abrirApp,
  CELULAR,
  COMPUTADOR,
  contexto,
  escolherPerfil,
  esperarApp,
  esperarContagem,
  esperarTransicao,
  irParaAba,
  irParaPasso,
  pagina,
  PASSO,
  passoVisivel,
  recarregar,
  registrarGanchos,
  texto,
} from './apoio.js';

registrarGanchos();

describe('histórico', () => {
  /** Mede 10 × 10 m, põe o nome, salva e começa outro em branco. */
  async function salvarOrcamentoDe(cliente) {
    await irParaPasso(PASSO.TERRENO);
    await pagina.fill('#medida-0-0', '10');
    await pagina.fill('#medida-0-1', '10');
    await irParaPasso(PASSO.ENVIAR);
    await pagina.fill('#cliente', cliente);
    await pagina.click('#salvar');
    await pagina.click('#novo');
  }

  it('salva, reabre no resumo e atualiza o mesmo orçamento', async () => {
    await salvarOrcamentoDe('Dona Lúcia');
    await irParaAba('salvos');
    assert.equal(await texto('#contagem-historico'), '· 1');

    await pagina.click('[data-acao="abrir"]');
    assert.equal(await passoVisivel(), String(PASSO.ENVIAR), 'abre direto no resumo, pronto pra reenviar');
    assert.equal(await pagina.inputValue('#cliente'), 'Dona Lúcia');

    await irParaPasso(PASSO.TERRENO);
    await pagina.fill('#medida-0-0', '20');
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#salvar');
    assert.equal(await pagina.locator('#lista-historico li').count(), 1, 'não duplica');
    assert.match(await pagina.locator('#lista-historico').innerText(), /R\$\s280,00/); // 20 × 10 × 1,3 + 20
  });

  it('busca por cliente sem acento', async () => {
    await salvarOrcamentoDe('Dona Lúcia');
    await salvarOrcamentoDe('Seu João');
    await irParaAba('salvos');
    await pagina.fill('#busca', 'joao');
    assert.equal(await pagina.locator('#lista-historico li').count(), 1);
    assert.match(await texto('#lista-historico'), /Seu João/);
  });

  it('apagar pode ser desfeito', async () => {
    await salvarOrcamentoDe('Dona Lúcia');
    await irParaAba('salvos');
    await pagina.click('[data-acao="apagar"]');
    assert.match(await texto('#lista-historico'), /Nenhum orçamento salvo/);
    await pagina.click('#aviso button');
    assert.equal(await pagina.locator('#lista-historico li').count(), 1);
  });

  it('não salva orçamento vazio', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#novo');
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#salvar');
    assert.match(await texto('#aviso'), /Preencha medidas e serviço/);
    assert.equal(await pagina.locator('#lista-historico li').count(), 0);
  });
});

describe('situação dos orçamentos', () => {
  /** Situação mostrada no primeiro cartão da aba Salvos. */
  const situacao = () => texto('#lista-historico li .etiqueta');

  it('"Só salvar" fica como Não enviado; copiar marca como Enviado', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#salvar');
    await irParaAba('salvos');
    assert.equal(await situacao(), 'Não enviado');
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#copiar');
    await irParaAba('salvos');
    assert.equal(await situacao(), 'Enviado');
    assert.equal(await pagina.locator('#lista-historico li').count(), 1, 'continua um só');
  });

  it('o botão de próximo passo leva até Pago, e desfazer volta', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#copiar');
    await irParaAba('salvos');
    for (const [rotulo, depois] of [
      ['Cliente aprovou', 'Aprovado'],
      ['Serviço feito', 'Feito'],
      ['Recebi o pagamento', 'Pago'],
    ]) {
      await pagina.click(`[data-acao="status"]:has-text("${rotulo}")`);
      assert.equal(await situacao(), depois);
    }
    assert.equal(await pagina.locator('[data-acao="status"]').count(), 0, 'pago não tem próximo passo');
    await pagina.click('#aviso button');
    assert.equal(await situacao(), 'Feito');
  });

  it('dá para corrigir a situação pela lista e salvar de novo não perde a situação', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#salvar');
    await irParaAba('salvos');
    await pagina.selectOption('[data-mudar-status]', 'aprovado');
    assert.equal(await situacao(), 'Aprovado');
    await pagina.click('[data-acao="abrir"]');
    await pagina.click('#salvar');
    await irParaAba('salvos');
    assert.equal(await situacao(), 'Aprovado');
  });

  it('filtra por situação com contagem e busca pelo código', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.fill('#cliente', 'Ana');
    await pagina.click('#salvar');
    await pagina.click('#novo');
    await pagina.fill('#medida-0-0', '10');
    await pagina.fill('#medida-0-1', '10');
    await irParaPasso(PASSO.ENVIAR);
    await pagina.fill('#cliente', 'Bia');
    await pagina.click('#copiar');
    await irParaAba('salvos');
    assert.match(await texto('[data-filtro="enviado"]'), /Enviado 1/);
    await pagina.click('[data-filtro="enviado"]');
    assert.equal(await pagina.locator('#lista-historico li').count(), 1);
    assert.match(await texto('#lista-historico'), /Bia/);
    await pagina.click('[data-filtro="todos"]');
    const codigo = (await texto('#lista-historico li:last-child .codigo')).replace('Código ', '');
    await pagina.fill('#busca', codigo.toLowerCase());
    assert.equal(await pagina.locator('#lista-historico li').count(), 1);
    assert.match(await texto('#lista-historico'), /Ana/);
  });
});

describe('aba Rendimentos', () => {
  /** Valor do cartão depois que a contagem termina. */
  async function numero(rotulo) {
    await esperarContagem();
    return texto(`.numero:has(dt:text-is("${rotulo}")) dd`);
  }

  it('Salvos e Rendimentos são abas separadas', async () => {
    await irParaAba('salvos');
    assert.equal(await pagina.locator('#resumo-mes').isVisible(), false, 'resumo não fica no histórico');
    assert.ok(await pagina.locator('#lista-historico').isVisible());
    await irParaAba('rendimentos');
    assert.equal(await texto('#titulo-tela'), 'Rendimentos');
    assert.ok(await pagina.locator('#resumo-mes').isVisible());
    assert.equal(await pagina.locator('#lista-historico').isVisible(), false, 'histórico não fica nos rendimentos');
  });

  it('mostra orçado, recebido e a receber, e troca de mês', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#copiar'); // R$ 144,80
    await irParaAba('rendimentos');
    assert.equal(await numero('Orçado'), 'R$ 144,80');
    assert.equal(await numero('Recebido'), 'R$ 0,00');

    await irParaAba('salvos');
    await pagina.selectOption('[data-mudar-status]', 'feito');
    await irParaAba('rendimentos');
    assert.equal(await numero('A receber'), 'R$ 144,80');
    await pagina.click('#lista-a-receber [data-acao="status"]'); // Recebi o pagamento
    assert.equal(await numero('Recebido'), 'R$ 144,80');
    assert.equal(await numero('A receber'), 'R$ 0,00');

    const mesAtual = await texto('#titulo-resumo');
    await pagina.click('[data-mudar-mes="-1"]');
    assert.notEqual(await texto('#titulo-resumo'), mesAtual);
    assert.equal(await numero('Orçado'), 'R$ 0,00');
    assert.equal(await numero('A receber'), 'R$ 0,00', 'a receber não depende do mês e aqui está zerado');
  });

  it('quem falta pagar aparece em "A receber" e vai para "Recebidos" ao marcar o pagamento', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.fill('#cliente', 'Dona Lúcia');
    await pagina.click('#copiar');
    await irParaAba('rendimentos');
    assert.match(await texto('#lista-a-receber'), /Nada a receber/);

    await irParaAba('salvos');
    await pagina.click('[data-acao="status"]'); // Cliente aprovou
    await irParaAba('rendimentos');
    assert.match(await texto('#lista-a-receber'), /Dona Lúcia/);
    await pagina.click('#lista-a-receber [data-acao="status"]'); // Serviço feito
    await pagina.click('#lista-a-receber [data-acao="status"]'); // Recebi o pagamento
    assert.match(await texto('#lista-a-receber'), /Nada a receber/);
    assert.match(await texto('#lista-recebidos'), /Dona Lúcia/);

    await pagina.click('#aviso button'); // Desfazer
    assert.match(await texto('#lista-a-receber'), /Dona Lúcia/);
  });

  it('as 6 abas cabem no celular, do pequeno ao grande, mesmo com uma fonte larga', async () => {
    // Fonte larga de propósito: no celular sem internet (ou no CI) a Barlow pode não carregar.
    await pagina.addStyleTag({
      content: ".abas button { font-family: 'DejaVu Sans', Verdana, sans-serif !important }",
    });
    await irParaAba('rendimentos');
    for (const largura of [320, 360, 390]) {
      await pagina.setViewportSize({ width: largura, height: 640 });
      await pagina.waitForFunction(() => document.getAnimations().length === 0);
      // No celular só a aba atual mostra o nome (inteiro); as outras ficam só com o ícone.
      const abas = await pagina.locator('.abas button').evaluateAll((botoes) =>
        botoes.map((botao) => {
          const nome = /** @type {HTMLElement} */ (botao.querySelector('.rotulo > span'));
          const inteiro = nome.clientWidth > 0 && nome.scrollWidth <= nome.clientWidth;
          return {
            mostraNome: botao.hasAttribute('aria-current') ? inteiro : nome.clientWidth === 0,
            cabe: botao.scrollWidth <= botao.clientWidth,
          };
        }),
      );
      assert.deepEqual(abas, Array(6).fill({ mostraNome: true, cabe: true }), `${largura}px`);
      assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
    }
  });

  it('no computador as abas ficam num menu flutuante que abre pelo botão do canto', async () => {
    const menu = pagina.locator('#abrir-menu');
    const abas = pagina.locator('#menu-abas');
    assert.equal(await abas.isVisible(), false, 'menu começa fechado');

    await menu.click();
    assert.equal(await menu.getAttribute('aria-expanded'), 'true');
    assert.ok(await abas.isVisible());
    await pagina.click('.abas [data-aba="salvos"]');
    await esperarTransicao();
    assert.equal(await texto('#titulo-tela'), 'Orçamentos salvos');
    assert.equal(await menu.getAttribute('aria-expanded'), 'false', 'escolher uma aba fecha o menu');

    await menu.click();
    await pagina.keyboard.press('Escape');
    assert.equal(await menu.getAttribute('aria-expanded'), 'false', 'Esc fecha o menu');
    await pagina.waitForFunction(() => getComputedStyle(document.getElementById('menu-abas')).visibility === 'hidden');

    await menu.click();
    await pagina.mouse.click(900, 500);
    assert.equal(await menu.getAttribute('aria-expanded'), 'false', 'clicar fora fecha o menu');

    await pagina.setViewportSize(CELULAR);
    assert.equal(await menu.isVisible(), false, 'no celular o botão some');
    assert.ok(await abas.isVisible(), 'no celular as abas voltam para a barra de baixo');
  });
});

describe('aba Agenda', () => {
  it('agenda um compromisso avulso, avisa de conflito e conclui', async () => {
    await irParaAba('agenda');
    assert.equal(await texto('#titulo-tela'), 'Agenda');
    await pagina.click('#novo-compromisso');
    await pagina.fill('#ag-titulo', 'Medir terreno');
    await pagina.fill('#ag-hora', '09:00');
    await pagina.click('[data-agenda-form="salvar"]');
    assert.match(await pagina.locator('#lista-agenda').innerText(), /Medir terreno/);

    await pagina.click('#novo-compromisso');
    await pagina.fill('#ag-titulo', 'Orçar jardim');
    await pagina.fill('#ag-hora', '09:30');
    assert.match(await texto('#ag-aviso'), /Medir terreno/, 'avisa do horário ocupado, sem impedir');
    await pagina.click('[data-agenda-form="salvar"]');
    assert.equal(await pagina.locator('#lista-agenda .compromisso').count(), 2);

    await pagina.locator('[data-agenda-acao="feito"]').first().click();
    assert.equal(
      await pagina.locator('#lista-agenda .compromisso:not(.concluido)').count(),
      1,
      'concluído sai dos próximos',
    );
  });

  it('um orçamento salvo ganha "Agendar" e depois a etiqueta com a data', async () => {
    await irParaPasso(PASSO.TERRENO);
    await pagina.fill('#medida-0-0', '10');
    await pagina.fill('#medida-0-1', '10');
    await irParaPasso(PASSO.ENVIAR);
    await pagina.fill('#cliente', 'Cliente Teste');
    await pagina.click('#salvar');
    await irParaAba('salvos');
    await pagina.click('[data-acao="agendar"]');
    await pagina.waitForFunction(() => document.getElementById('titulo-tela')?.textContent === 'Agenda');
    await esperarTransicao();
    await esperarContagem();
    assert.equal(await texto('#titulo-tela'), 'Agenda');
    assert.equal(await pagina.inputValue('#ag-cliente'), 'Cliente Teste');
    await pagina.click('[data-agenda-form="salvar"]');
    await irParaAba('salvos');
    assert.match(await pagina.locator('#lista-historico').innerText(), /Agendado \d\d\/\d\d/);
  });
});

describe('reabrir com os preços da época', () => {
  /** Sobe o corte de grama de R$ 1 para R$ 2 por m² na aba Preços (o exemplo passa de R$ 144,80 para R$ 269,60). */
  async function reajustarOCorte() {
    await irParaAba('precos');
    await pagina.fill('[data-preco-do-servico="0"]', '2');
  }

  it('orçamento enviado reabre com o valor que o cliente recebeu, e dá para usar os preços de hoje', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#copiar'); // R$ 144,80, vira Enviado
    await reajustarOCorte();
    await irParaAba('salvos');
    assert.match(await texto('#lista-historico'), /R\$ 144,80/);

    await pagina.click('[data-acao="abrir"]');
    // A troca para o resumo acontece dentro de uma transição: espera o aviso aparecer em vez de olhar uma vez só.
    await esperarTransicao();
    await pagina.locator('#aviso-precos').waitFor({ state: 'visible' });
    assert.equal(await texto('#total'), 'R$ 144,80', 'continua o valor enviado');
    assert.match(await texto('#aviso'), /valores são os da época do envio/);

    await recarregar();
    assert.equal(await texto('#total'), 'R$ 144,80', 'depois de recarregar também');

    await pagina.click('#usar-precos-de-hoje');
    assert.equal(await texto('#total'), 'R$ 269,60');
    await pagina.locator('#aviso-precos').waitFor({ state: 'hidden' });

    await pagina.click('#aviso button'); // Desfazer
    assert.equal(await texto('#total'), 'R$ 144,80');
    await pagina.locator('#aviso-precos').waitFor({ state: 'visible' });
  });

  it('orçamento ainda não enviado reabre com a tabela de hoje e avisa que o valor mudou', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#salvar'); // R$ 144,80, continua Não enviado
    await reajustarOCorte();
    await irParaAba('salvos');
    await pagina.click('[data-acao="abrir"]');
    assert.equal(await texto('#total'), 'R$ 269,60');
    assert.equal(await pagina.locator('#aviso-precos').isVisible(), false);
    assert.match(await texto('#aviso'), /O valor mudou: era R\$ 144,80, agora R\$ 269,60/);
  });
});

describe('histórico perto do limite', () => {
  /**
   * Põe `quantos` orçamentos no aparelho do Visitante (que não tem nuvem para sobrescrever), direto no
   * armazenamento, e recarrega.
   */
  async function encherHistorico(quantos) {
    await pagina.evaluate((total) => {
      const pedido = { partes: [{ forma: 'retangulo', medidas: [10, 10] }], servicosSelecionados: ['corte'] };
      const registros = Array.from({ length: total }, (_, indice) => ({
        id: `orc-teste-${indice}`,
        salvoEm: 1_700_000_000_000 - indice,
        cliente: `Cliente ${indice}`,
        endereco: '',
        areaTotal: 100,
        total: 100,
        resumoDosServicos: 'Corte de grama',
        pedido,
      }));
      localStorage.setItem('orcamento-jardinagem:visitante:historico', JSON.stringify(registros));
    }, quantos);
    await recarregar();
    await irParaAba('salvos');
  }

  it('avisa quando faltam poucos para os mais antigos serem apagados, e fica quieto antes disso', async () => {
    await contexto.close();
    await abrirApp(COMPUTADOR, { entrar: false });
    await escolherPerfil('visitante');
    await pagina.locator('#tela-login').waitFor({ state: 'hidden' });
    await esperarApp(pagina);
    await encherHistorico(100);
    assert.equal(await pagina.locator('#aviso-limite').isVisible(), false);
    await encherHistorico(280);
    assert.match(await texto('#aviso-limite'), /280 de 300 orçamentos salvos.*mais antigos são apagados/);
  });
});
