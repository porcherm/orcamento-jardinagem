/**
 * Testes de ponta a ponta: Como a tela se comporta: tamanhos, textos compridos, animações e sem internet.
 * Abrem o app de verdade num Chromium (Playwright) e usam a tela como o usuário usaria.
 *
 * Rodar: npm run test:e2e
 * (na primeira vez: npx playwright install chromium)
 */
import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  abrirApp,
  CELULAR,
  contexto,
  esperarContagem,
  esperarTransicao,
  fazerLogin,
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

describe('textos compridos', () => {
  it('nome e endereço enormes sem espaço não empurram a tela para o lado', async () => {
    await pagina.setViewportSize({ width: 360, height: 700 });
    await irParaPasso(PASSO.ENVIAR);
    await pagina.fill('#cliente', 'A'.repeat(80));
    await pagina.fill('#endereco', `Rua${'B'.repeat(80)}`);
    await pagina.click('#salvar');
    await irParaAba('salvos');
    assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
  });
});

describe('sem internet', () => {
  it('depois de aberto uma vez, abre e calcula offline', async () => {
    await contexto.close();
    // Aqui o service worker trabalha de verdade (nos outros testes ele fica bloqueado).
    await abrirApp(CELULAR, { serviceWorkers: 'allow' });
    await pagina.evaluate(() => navigator.serviceWorker.ready);
    // Com o service worker no controle, recarregar guarda a biblioteca do login no aparelho.
    await recarregar();

    await contexto.setOffline(true);
    await recarregar();
    assert.equal(await pagina.locator('#tela-login').isVisible(), false, 'continua conectado');
    await pagina.fill('#medida-0-0', '20');
    assert.equal(await texto('#barra-valor'), 'R$ 228,00');
  });
});

describe('celular', () => {
  beforeEach(async () => {
    await contexto.close();
    await abrirApp(CELULAR);
  });

  const temRolagemLateral = () => pagina.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

  it('nenhuma tela tem rolagem para os lados, e o desenho do terreno aparece', async () => {
    assert.equal(await pagina.locator('#desenho > rect').count(), 1, 'o terreno (fora o padrão da grama)');
    for (const passo of Object.values(PASSO)) {
      await irParaPasso(passo);
      assert.equal(await temRolagemLateral(), false, `passo ${passo}`);
    }
    for (const aba of ['salvos', 'precos']) {
      await irParaAba(aba);
      assert.equal(await temRolagemLateral(), false, `aba ${aba}`);
    }
  });

  it('o botão Próximo e as abas ficam sempre à vista no rodapé', async () => {
    await irParaPasso(PASSO.SERVICO); // a lista de serviços é mais alta que a tela
    await pagina.mouse.wheel(0, 2000);
    const rodape = await pagina.locator('.rodape').boundingBox();
    assert.ok(rodape && rodape.y + rodape.height <= CELULAR.height + 1, 'rodapé dentro da tela');
    assert.ok(await pagina.locator('#proximo-passo').isVisible());
  });
});

describe('nada foge da tela, do celular pequeno ao monitor grande', () => {
  /**
   * Procura o que está "fugindo": rolagem para o lado, elemento saindo da tela e texto mais
   * largo que a própria caixa (botão com o nome cortado, valor vazando do cartão...).
   * Recortes de propósito (nomes que se recolhem nas abas e nos passos) ficam de fora.
   */
  const procurarCoisasFugindo = () =>
    pagina.evaluate(() => {
      const largura = window.innerWidth;
      const descrever = (el) => `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 25)}"`;
      const visivel = (el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
      const recortaDeLado = (el) => getComputedStyle(el).overflowX !== 'visible';
      const dentroDeRecorte = (el) => {
        for (let pai = el.parentElement; pai && pai !== document.body; pai = pai.parentElement) {
          if (recortaDeLado(pai)) return true;
        }
        return false;
      };
      const saiDaTela = (el) => {
        const caixa = el.getBoundingClientRect();
        return !dentroDeRecorte(el) && (caixa.right > largura + 1 || caixa.left < -1);
      };
      // Campos rolam o próprio texto; .filtros rola de lado de propósito; os nomes das abas e
      // dos passos se recolhem de propósito.
      const podeSerMaisLargo = (el) =>
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) ||
        getComputedStyle(el).display === 'inline' ||
        ['auto', 'scroll'].includes(getComputedStyle(el).overflowX) ||
        (recortaDeLado(el) && el.matches('.rotulo > span, .so-leitor, #menu-abas'));
      const maisLargoQueACaixa = (el) =>
        !podeSerMaisLargo(el) && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1;

      // O que o Leaflet desenha dentro do mapa (controles, créditos) não é nosso e se recorta sozinho.
      const elementos = [...document.querySelectorAll('body *')].filter(
        (el) =>
          el instanceof HTMLElement &&
          !el.closest('.leaflet-container') &&
          visivel(el) &&
          el.getBoundingClientRect().width > 0,
      );
      return [
        ...(document.documentElement.scrollWidth > largura ? ['a página rola para o lado'] : []),
        ...elementos.filter(saiDaTela).map((el) => `${descrever(el)} sai da tela`),
        ...elementos.filter(maisLargoQueACaixa).map((el) => `${descrever(el)} é mais largo que a caixa`),
      ];
    });

  /** Rola até o fim e confere que o fim do conteúdo não fica escondido atrás do rodapé fixo. */
  const fimEscondidoNoRodape = () =>
    pagina.evaluate(async () => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      await new Promise((pronto) => window.requestAnimationFrame(() => window.requestAnimationFrame(pronto)));
      const topoDoRodape = /** @type {HTMLElement} */ (document.querySelector('.rodape')).getBoundingClientRect().top;
      const fundo = Math.max(
        ...[...document.querySelectorAll('.conteudo *')]
          .filter((el) => el instanceof HTMLElement && !el.closest('.leaflet-container') && el.checkVisibility())
          .map((el) => el.getBoundingClientRect().bottom),
      );
      window.scrollTo(0, 0);
      return fundo > topoDoRodape + 1;
    });

  const esperarAnimacoes = () =>
    pagina.waitForFunction(() => document.getAnimations().every((animacao) => animacao.playState !== 'running'));

  for (const tamanho of [
    { width: 320, height: 568 },
    { width: 360, height: 640 },
    { width: 414, height: 896 },
    { width: 640, height: 900 },
    { width: 641, height: 900 },
    { width: 768, height: 1024 },
    { width: 1024, height: 600 },
    { width: 1440, height: 900 },
  ]) {
    it(`${tamanho.width}×${tamanho.height}: todas as telas, com nome comprido e valores altos`, async () => {
      await contexto.close();
      await abrirApp(tamanho);
      // Fonte larga: reproduz em qualquer sistema as medidas do Linux do GitHub, sem a fonte do Google.
      await pagina.addStyleTag({ content: "* { font-family: Verdana, 'DejaVu Sans', sans-serif !important; }" });
      await irParaAba('conta');
      await pagina.fill('#pix', 'maria.aparecida.dos.santos.oliveira@provedor-de-email.com.br');
      await irParaPasso(PASSO.TERRENO);
      await pagina.fill('#medida-0-0', '1500');
      await pagina.fill('#medida-0-1', '900');
      await irParaPasso(PASSO.ENVIAR);
      await pagina.fill('#cliente', 'Maria Aparecida dos Santos Oliveira Junqueira Filha');
      await pagina.click('#salvar');

      for (const passo of Object.values(PASSO)) {
        await irParaPasso(passo);
        await esperarAnimacoes();
        assert.deepEqual(await procurarCoisasFugindo(), [], `passo ${passo}`);
        assert.equal(await fimEscondidoNoRodape(), false, `passo ${passo}: fim atrás do rodapé`);
      }
      for (const aba of ['salvos', 'rendimentos', 'precos', 'conta']) {
        await irParaAba(aba);
        await esperarAnimacoes();
        assert.deepEqual(await procurarCoisasFugindo(), [], `aba ${aba}`);
        assert.equal(await fimEscondidoNoRodape(), false, `aba ${aba}: fim atrás do rodapé`);
      }

      const menu = pagina.locator('#abrir-menu');
      if (await menu.isVisible()) {
        await menu.click();
        await esperarAnimacoes();
        const caixas = await pagina.evaluate(() => {
          const caixa = (seletor) =>
            /** @type {HTMLElement} */ (document.querySelector(seletor)).getBoundingClientRect();
          return { menu: caixa('#menu-abas'), botao: caixa('#abrir-menu'), titulo: caixa('#titulo-tela') };
        });
        assert.ok(caixas.menu.bottom <= tamanho.height, 'o menu aberto cabe na altura da tela');
        assert.ok(caixas.botao.right <= caixas.titulo.left, 'o botão do menu não cobre o título');
      }
    });
  }
});

describe('animações', () => {
  const opacidades = () =>
    pagina.locator('[data-passo]:visible > *').evaluateAll((blocos) => blocos.map((b) => getComputedStyle(b).opacity));

  /** Muda o preço (na aba Preços) e volta ao orçamento, onde o total conta até o valor novo. */
  async function voltarComTotalNovo() {
    await irParaAba('precos');
    await pagina.fill('[data-preco-do-servico="0"]', '2');
    await irParaAba('orcamento');
  }

  /** Grava tudo o que o leitor de tela poderia ouvir de um elemento (sem o que é aria-hidden). */
  const vigiarTextoAcessivel = (seletor) =>
    pagina.evaluate((alvo) => {
      const elemento = /** @type {HTMLElement} */ (document.querySelector(alvo));
      const ouvido = /** @type {any} */ (window);
      ouvido.ouvidos = [];
      ouvido.contou = false;
      new window.MutationObserver(() => {
        const copia = /** @type {HTMLElement} */ (elemento.cloneNode(true));
        copia.querySelectorAll('[aria-hidden="true"]').forEach((escondido) => {
          ouvido.contou = true;
          escondido.remove();
        });
        ouvido.ouvidos.push(copia.textContent?.replace(/\u00a0/g, ' '));
      }).observe(elemento, { childList: true, subtree: true, characterData: true });
    }, seletor);

  it('depois de trocar de passo os blocos terminam visíveis, e a marca da cascata sai', async () => {
    await pagina.click('#proximo-passo');
    assert.equal(await pagina.locator('[data-passo="1"].entrando').count(), 1);
    await pagina.waitForFunction(() => !document.querySelector('.entrando, [data-entra]'));
    assert.ok((await opacidades()).every((opacidade) => opacidade === '1'));
    await pagina.check('[data-servico="poda"]');
    assert.equal(await pagina.locator('.entrando').count(), 0, 'redesenhar não reanima');
  });

  it('Próximo duas vezes bem rápido termina no passo certo', async () => {
    await pagina.locator('#proximo-passo').dblclick();
    assert.equal(await passoVisivel(), '2');
  });

  it('um toque durante a troca de aba não se perde', async () => {
    await pagina.setViewportSize(CELULAR);
    const centro = async (aba) => {
      const caixa = await pagina.locator(`.abas [data-aba="${aba}"]`).boundingBox();
      assert.ok(caixa);
      return /** @type {const} */ ([caixa.x + caixa.width / 2, caixa.y + caixa.height / 2]);
    };
    // Toques por coordenada: o click() do Playwright esperaria a animação acabar.
    await pagina.mouse.click(...(await centro('salvos')));
    await pagina.waitForTimeout(60);
    await pagina.mouse.click(...(await centro('precos')));
    await esperarTransicao();
    assert.equal(await texto('#titulo-tela'), 'Meus preços');
  });

  it('o total termina exato, e o leitor de tela nunca ouve um valor intermediário', async () => {
    await irParaAba('precos');
    await pagina.fill('[data-preco-do-servico="0"]', '2');
    await vigiarTextoAcessivel('#barra-valor');
    await irParaAba('orcamento');
    await esperarContagem();
    assert.equal(await texto('#barra-valor'), 'R$ 269,60');
    const { ouvidos, contou } = await pagina.evaluate(() => {
      const { ouvidos: lista, contou: houve } = /** @type {any} */ (window);
      return { ouvidos: lista, contou: houve };
    });
    assert.ok(contou, 'houve contagem');
    assert.deepEqual([...new Set(ouvidos)], ['R$ 269,60']);
  });

  it('digitar uma medida troca o total direto, sem contar', async () => {
    await pagina.fill('#medida-0-0', '20');
    assert.equal(await pagina.locator('#barra-valor > span').count(), 0);
    assert.equal(await texto('#barra-valor'), 'R$ 228,00');
  });

  it('os números de Rendimentos contam e terminam exatos', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#copiar');
    await irParaAba('rendimentos');
    await esperarContagem();
    assert.equal(await texto('[data-numero="orcado"]'), 'R$ 144,80');
    await pagina.click('[data-mudar-mes="-1"]');
    await esperarContagem();
    assert.equal(await texto('[data-numero="orcado"]'), 'R$ 0,00');
  });

  it('com reduzir movimento nada anima e o total aparece certo na hora', async () => {
    await pagina.emulateMedia({ reducedMotion: 'reduce' });
    await voltarComTotalNovo();
    assert.equal(await texto('#barra-valor'), 'R$ 269,60');
    await pagina.click('#proximo-passo');
    const animados = await pagina.evaluate(
      () => [...document.querySelectorAll('*')].filter((el) => getComputedStyle(el).animationName !== 'none').length,
    );
    assert.equal(animados, 0);
    assert.equal(await pagina.locator('.entrando').count(), 0);
  });

  for (const suporte of [true, false]) {
    it(`o login funciona ${suporte ? 'com' : 'sem'} View Transitions`, async () => {
      await contexto.close();
      await abrirApp(CELULAR, { entrar: false });
      if (!suporte) {
        await contexto.addInitScript(() => delete (/** @type {any} */ (window).Document.prototype.startViewTransition));
        await recarregar();
        assert.equal(await pagina.evaluate(() => 'startViewTransition' in document), false);
      }
      await fazerLogin();
      await pagina.locator('#tela-login').waitFor({ state: 'hidden' });
      await esperarTransicao();
      await pagina.click('#proximo-passo');
      assert.equal(await passoVisivel(), '1');
      await irParaAba('salvos');
      assert.equal(await texto('#titulo-tela'), 'Orçamentos salvos');
    });
  }
});
