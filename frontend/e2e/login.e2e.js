/**
 * Testes de ponta a ponta: Login, conta e dados na nuvem.
 * Abrem o app de verdade num Chromium (Playwright) e usam a tela como o usuário usaria.
 *
 * Rodar: npm run test:e2e
 * (na primeira vez: npx playwright install chromium)
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BIBLIOTECA_DA_FIREBASE } from './firebase-falso.js';
import {
  abrirApp,
  CELULAR,
  COMPUTADOR,
  contexto,
  escolherPerfil,
  esperarApp,
  esperarTransicao,
  fazerLogin,
  irParaAba,
  irParaPasso,
  mensagem,
  pagina,
  PASSO,
  recarregar,
  registrarGanchos,
  texto,
} from './apoio.js';

registrarGanchos();

describe('tela de login', () => {
  /** @param {{width: number, height: number}} tamanho */
  async function abrirSemEntrar(tamanho) {
    await contexto.close();
    await abrirApp(tamanho, { entrar: false });
  }

  it('aparece ao abrir o app e esconde o app por trás', async () => {
    await abrirSemEntrar(COMPUTADOR);
    assert.ok(await pagina.locator('#tela-login').isVisible());
    assert.equal(await pagina.locator('.conteudo').evaluate((el) => el.inert), true, 'app inacessível por Tab');
  });

  it('no computador o quadro fica no meio do lado esquerdo, com fundo verde', async () => {
    await abrirSemEntrar(COMPUTADOR);
    const quadro = await pagina.locator('.login-cartao').boundingBox();
    assert.ok(quadro);
    assert.ok(quadro.x + quadro.width < COMPUTADOR.width / 2, 'inteiro na metade esquerda');
    const centroVertical = quadro.y + quadro.height / 2;
    assert.ok(Math.abs(centroVertical - COMPUTADOR.height / 2) < 4, 'centralizado na altura');
    const fundo = await pagina.locator('#tela-login').evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.equal(fundo, 'rgb(31, 77, 43)'); // Verde Mata #1F4D2B
  });

  it('no celular o quadro fica centralizado', async () => {
    await abrirSemEntrar(CELULAR);
    const quadro = await pagina.locator('.login-cartao').boundingBox();
    assert.ok(quadro);
    const sobraEsquerda = quadro.x;
    const sobraDireita = CELULAR.width - quadro.x - quadro.width;
    assert.ok(Math.abs(sobraEsquerda - sobraDireita) < 2);
  });

  it('Entrar abre o app, e recarregar não pede login de novo', async () => {
    await abrirSemEntrar(COMPUTADOR);
    await fazerLogin();
    await esperarTransicao();
    assert.equal(await pagina.locator('#tela-login').isVisible(), false);
    assert.ok(await pagina.locator('#proximo-passo').isVisible());
    await recarregar();
    assert.equal(await pagina.locator('#tela-login').isVisible(), false);
  });

  it('mostra o spinner enquanto o login carrega, e some depois', async () => {
    await abrirSemEntrar(CELULAR);
    const spinner = pagina.locator('#login-carregando');
    assert.equal(await spinner.isVisible(), false);
    // Segura a biblioteca do login para dar tempo de ver o carregamento.
    let liberar = () => {};
    const espera = new Promise((pronto) => (liberar = () => pronto(undefined)));
    await contexto.route(BIBLIOTECA_DA_FIREBASE, async (rota) => {
      await espera;
      await rota.fallback();
    });
    await pagina.reload({ waitUntil: 'commit' });
    await spinner.waitFor();
    assert.equal(await spinner.evaluate((el) => getComputedStyle(el, '::before').animationName), 'girar');
    liberar();
    await esperarApp(pagina);
    assert.equal(await spinner.isVisible(), false);
  });

  it('começa só com Entrar, que mostra Cristiano e Visitante', async () => {
    await abrirSemEntrar(CELULAR);
    const botoes = () => pagina.locator('#tela-login button:visible').allInnerTexts();
    assert.deepEqual(await botoes(), ['Entrar']);
    await pagina.click('#entrar');
    assert.deepEqual(await botoes(), ['Cristiano', 'Visitante', 'Voltar']);
    assert.equal(await pagina.locator('#tela-login input:visible').count(), 0);
  });

  it('Enter no campo da senha entra', async () => {
    await abrirSemEntrar(CELULAR);
    await escolherPerfil('cristiano');
    await pagina.fill('#login-email', 'teste@exemplo.com');
    await pagina.fill('#login-senha', 'segredo');
    await pagina.press('#login-senha', 'Enter');
    await esperarTransicao();
    assert.equal(await pagina.locator('#tela-login').isVisible(), false);
  });

  it('senha errada avisa e continua no login, e campo vazio avisa sem tentar', async () => {
    await abrirSemEntrar(CELULAR);
    await escolherPerfil('cristiano');
    await pagina.click('#entrar-conta');
    assert.match(await texto('#login-erro'), /Digite o e-mail e a senha/);
    await fazerLogin(pagina, 'teste@exemplo.com', 'errada');
    await pagina.waitForFunction(() => /incorretos/.test(document.getElementById('login-erro')?.textContent ?? ''));
    assert.ok(await pagina.locator('#tela-login').isVisible());
    assert.equal(await pagina.locator('#entrar-conta').isDisabled(), false, 'dá para tentar de novo');
  });

  it('a Conta mostra qual e-mail entrou', async () => {
    await irParaAba('conta');
    assert.match(await texto('#conta-email'), /teste@exemplo\.com/);
  });

  it('se a biblioteca do login não carregar, só o Visitante entra', async () => {
    await abrirSemEntrar(COMPUTADOR);
    await contexto.route(BIBLIOTECA_DA_FIREBASE, (rota) => rota.abort());
    await recarregar();
    assert.match(await texto('#login-erro'), /Não deu para carregar a conta/);
    assert.equal(await pagina.locator('.conteudo').evaluate((el) => el.inert), true);
    await pagina.click('#entrar');
    assert.equal(await pagina.locator('#perfil-cristiano').isDisabled(), true);
    await pagina.click('#perfil-visitante');
    await pagina.locator('#tela-login').waitFor({ state: 'hidden' });
  });

  it('o Visitante não vê os dados do Cristiano nem grava na nuvem', async () => {
    const salvos = () => pagina.locator('#lista-historico li').count();
    const nuvem = () => pagina.evaluate(() => localStorage.getItem('firebase-falso:nuvem') ?? '{}');
    const salvarUm = async () => {
      await irParaPasso(PASSO.ENVIAR);
      await pagina.click('#salvar');
    };
    const trocarPara = async (perfil) => {
      await irParaAba('conta');
      await pagina.click('#sair');
      await escolherPerfil(perfil);
      await pagina.locator('#tela-login').waitFor({ state: 'hidden' });
      await esperarApp(pagina);
    };

    await salvarUm();
    const antes = await nuvem();
    await trocarPara('visitante');
    await irParaAba('salvos');
    assert.equal(await salvos(), 0);
    await salvarUm();
    assert.equal(await nuvem(), antes, 'nada do visitante vai para a nuvem');
    await recarregar();
    assert.equal(await pagina.locator('#tela-login').isVisible(), false, 'continua como visitante');

    await trocarPara('cristiano');
    await irParaAba('salvos');
    assert.equal(await salvos(), 1);
  });
});

describe('foco do teclado e leitor de tela', () => {
  it('depois de entrar, o foco vai para o título da tela', async () => {
    await contexto.close();
    await abrirApp(COMPUTADOR, { entrar: false });
    await escolherPerfil('cristiano');
    await pagina.fill('#login-email', 'teste@exemplo.com');
    await pagina.fill('#login-senha', 'segredo');
    await pagina.press('#login-senha', 'Enter');
    await esperarTransicao();
    assert.equal(await pagina.evaluate(() => document.activeElement?.id), 'titulo-tela');
  });

  it('ao trocar de passo ou de aba, o foco vai para o título da tela nova', async () => {
    await pagina.click('#proximo-passo');
    assert.equal(await pagina.evaluate(() => document.activeElement?.id), 'titulo-servico');
    await irParaAba('salvos');
    assert.match(await pagina.evaluate(() => document.activeElement?.textContent ?? ''), /Todos os orçamentos/);
    await irParaAba('rendimentos');
    assert.equal(await pagina.evaluate(() => document.activeElement?.id), 'titulo-resumo');
  });
});

describe('aba Conta', () => {
  it('telefone e Pix ficam na Conta (não mais em Preços) e vão para o orçamento', async () => {
    await irParaAba('precos');
    assert.equal(await pagina.locator('#pix').isVisible(), false);
    await irParaAba('conta');
    assert.equal(await texto('#titulo-tela'), 'Minha conta');
    await pagina.fill('#telefone', '(51) 99999-0000');
    await pagina.fill('#pix', 'cris@pix.com');
    assert.match(await mensagem(), /Pix: cris@pix\.com/);
    await recarregar();
    await irParaAba('conta');
    assert.equal(await pagina.inputValue('#pix'), 'cris@pix.com', 'fica salvo');
  });

  it('Sair volta para o login sem perder os orçamentos', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#salvar');
    await irParaAba('conta');
    await pagina.click('#sair');
    assert.ok(await pagina.locator('#tela-login').isVisible());
    await recarregar();
    assert.ok(await pagina.locator('#tela-login').isVisible(), 'continua fora depois de recarregar');
    // A conta segue conectada: não pede a senha de novo.
    await escolherPerfil('cristiano');
    await esperarTransicao();
    await irParaAba('salvos');
    assert.equal(await pagina.locator('#lista-historico li').count(), 1);
  });

  it('ícones: Conta usa o sol e Preços tem um ícone próprio', async () => {
    const desenho = (aba) => pagina.locator(`.abas [data-aba="${aba}"] svg`).innerHTML();
    assert.match(await desenho('conta'), /<circle cx="12" cy="12" r="3"/);
    assert.notEqual(await desenho('precos'), await desenho('conta'));
  });
});

describe('dados na nuvem', () => {
  const nuvem = () => pagina.evaluate(() => JSON.parse(localStorage.getItem('firebase-falso:nuvem') ?? '{}'));
  const salvos = () => pagina.locator('#lista-historico li').count();

  async function salvarUmOrcamento() {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#salvar');
  }

  async function entrarComo(email) {
    await irParaAba('conta');
    await pagina.click('#desconectar');
    await fazerLogin(pagina, email);
    await esperarTransicao();
    await pagina.waitForFunction(
      (valor) => document.getElementById('conta-email')?.textContent?.includes(valor),
      email,
    );
    await esperarApp(pagina);
  }

  it('orçamento salvo vai para a pasta da conta', async () => {
    await salvarUmOrcamento();
    const caminhos = Object.keys(await nuvem());
    assert.equal(caminhos.filter((caminho) => caminho.startsWith('usuarios/teste/orcamentos/')).length, 1);
  });

  it('aparelho sem os dados recebe os da nuvem', async () => {
    await salvarUmOrcamento();
    await pagina.evaluate(() => {
      Object.keys(localStorage)
        .filter((chave) => chave.startsWith('orcamento-jardinagem:'))
        .forEach((chave) => localStorage.removeItem(chave));
    });
    await recarregar();
    await escolherPerfil('cristiano');
    await esperarTransicao();
    await irParaAba('salvos');
    assert.equal(await salvos(), 1);
  });

  it('outra conta no mesmo aparelho não vê os orçamentos, e a primeira os recupera', async () => {
    await salvarUmOrcamento();
    await entrarComo('outra@exemplo.com');
    await irParaAba('salvos');
    assert.equal(await salvos(), 0);
    await entrarComo('teste@exemplo.com');
    await irParaAba('salvos');
    assert.equal(await salvos(), 1);
  });
});
