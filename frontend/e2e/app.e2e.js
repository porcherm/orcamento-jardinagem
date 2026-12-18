/**
 * Testes de ponta a ponta: abrem o app de verdade num Chromium (Playwright)
 * e usam a tela como o usuário usaria. Cobrem o main.js, que os testes
 * unitários não alcançam.
 *
 * Rodar: npm run test:e2e
 * (na primeira vez: npx playwright install chromium)
 */
import { after, before, beforeEach, afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { criarServidor } from '../../scripts/servidor.js';
import { BIBLIOTECA_DA_FIREBASE, usarFirebaseFalso } from './firebase-falso.js';

const CELULAR = { width: 390, height: 844 };
const COMPUTADOR = { width: 1200, height: 900 };

/** @type {import('node:http').Server} */
let servidor;
/** @type {import('playwright').Browser} */
let navegador;
/** @type {import('playwright').BrowserContext} */
let contexto;
/** @type {import('playwright').Page} */
let pagina;
/** @type {string[]} */
let errosNaPagina;
let enderecoDoApp = '';

before(async () => {
  servidor = criarServidor();
  await new Promise((pronto) => servidor.listen(0, () => pronto(undefined)));
  const endereco = servidor.address();
  enderecoDoApp = `http://localhost:${typeof endereco === 'object' && endereco ? endereco.port : 0}/`;
  navegador = await chromium.launch();
});

after(async () => {
  await navegador?.close();
  servidor?.close();
});

beforeEach(async () => {
  pagina = await abrirApp(COMPUTADOR);
});

afterEach(async () => {
  await contexto?.close();
  assert.deepEqual(errosNaPagina, [], 'A página não deve ter erros de JavaScript');
});

/**
 * Cada teste começa num navegador "limpo" (sem nada salvo) e já passa pelo login.
 * @param {{width: number, height: number}} tamanhoDaTela
 * @param {{entrar?: boolean}} [opcoes]
 */
async function abrirApp(tamanhoDaTela, { entrar = true } = {}) {
  contexto = await navegador.newContext({
    viewport: tamanhoDaTela,
    serviceWorkers: 'block',
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  // As fontes do Google não importam pro teste e deixariam ele dependente da internet.
  await contexto.route(/fonts\.(googleapis|gstatic)\.com/, (rota) => rota.abort());
  await usarFirebaseFalso(contexto);
  const novaPagina = await contexto.newPage();
  errosNaPagina = [];
  novaPagina.on('pageerror', (erro) => errosNaPagina.push(erro.message));
  await novaPagina.goto(enderecoDoApp);
  await esperarApp(novaPagina);
  if (entrar) {
    await fazerLogin(novaPagina);
    await esperarTransicao(novaPagina);
  }
  return novaPagina;
}

/** Na tela inicial, toca em Entrar e escolhe quem vai usar. */
async function escolherPerfil(perfil, umaPagina = pagina) {
  await umaPagina.click('#entrar');
  await umaPagina.click(`#perfil-${perfil}`);
}

/** Entra como Cristiano pela primeira vez no aparelho: escolhe, digita e-mail e senha. */
async function fazerLogin(umaPagina = pagina, email = 'teste@exemplo.com', senha = 'segredo') {
  if (!(await umaPagina.locator('#form-login').isVisible())) await escolherPerfil('cristiano', umaPagina);
  await umaPagina.fill('#login-email', email);
  await umaPagina.fill('#login-senha', senha);
  await umaPagina.click('#entrar-conta');
}

/** A troca de aba e a entrada no app mudam a tela um quadro depois, dentro de uma View Transition. */
const esperarTransicao = (umaPagina = pagina) =>
  umaPagina.waitForFunction(() => !document.documentElement.dataset.transicao);

/** Espera o main.js terminar de montar a tela (ele carrega depois do inicio.js). */
const esperarApp = (umaPagina) =>
  umaPagina.waitForFunction(
    () =>
      document.documentElement.dataset.pronto === 'app' &&
      document.getElementById('tela-login')?.dataset.estado !== 'carregando',
  );

/** Recarrega a página e espera o app ficar pronto. */
async function recarregar() {
  await pagina.reload();
  await esperarApp(pagina);
}

/** Texto do elemento, trocando o espaço especial que o Intl coloca depois do "R$". */
async function texto(seletor) {
  return (await pagina.locator(seletor).innerText()).replace(/ /g, ' ');
}

const mensagem = async () => (await pagina.locator('#mensagem').inputValue()).replace(/ /g, ' ');

const PASSO = { TERRENO: 0, SERVICO: 1, PLANTAS: 2, EXTRAS: 3, ENVIAR: 4 };

/** Clica no passo pela barra de passos, como o usuário faria. */
async function irParaPasso(passo) {
  // Em Salvos/Preços a barra de passos some: primeiro volta para a aba Orçamento, como a pessoa faria.
  if (!(await pagina.locator('#passos').isVisible())) await irParaAba('orcamento');
  await pagina.click(`#passos [data-ir-passo="${passo}"]`);
}

async function irParaAba(aba) {
  // No computador as abas ficam no menu flutuante: abre o menu antes, como a pessoa faria.
  const menu = pagina.locator('#abrir-menu');
  if ((await menu.isVisible()) && (await menu.getAttribute('aria-expanded')) !== 'true') await menu.click();
  await pagina.click(`.abas [data-aba="${aba}"]`);
  await esperarTransicao();
  await esperarContagem();
}

/** Durante a contagem o número tem dois spans; no fim volta a ser só texto. */
const esperarContagem = () =>
  pagina.waitForFunction(() => !document.querySelector('#barra-valor > span, [data-numero] > span'));

/** Qual seção de passo está aparecendo agora. */
const passoVisivel = () => pagina.locator('[data-passo]:visible').getAttribute('data-passo');

describe('tela de login', () => {
  /** @param {{width: number, height: number}} tamanho */
  async function abrirSemEntrar(tamanho) {
    await contexto.close();
    pagina = await abrirApp(tamanho, { entrar: false });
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

describe('navegação em passos e abas', () => {
  it('começa no passo Terreno, com o total no rodapé e sem botão voltar', async () => {
    assert.equal(await passoVisivel(), '0');
    assert.equal(await texto('#barra-valor'), 'R$ 144,80');
    assert.equal(await pagina.locator('#voltar-passo').isVisible(), false);
    assert.equal(await pagina.getAttribute('#passos [data-ir-passo="0"]', 'aria-current'), 'step');
  });

  it('Próximo avança até o resumo e Voltar retorna', async () => {
    await pagina.click('#proximo-passo');
    assert.equal(await passoVisivel(), '1');
    await pagina.click('#proximo-passo');
    assert.equal(await passoVisivel(), '2', 'passo Plantas');
    await pagina.click('#proximo-passo');
    assert.equal(await passoVisivel(), '3');
    assert.match(await texto('#proximo-passo'), /Ver orçamento/);
    await pagina.click('#proximo-passo');
    assert.equal(await passoVisivel(), '4');
    assert.equal(await texto('#titulo-tela'), 'Orçamento pronto');
    assert.equal(await pagina.locator('#barra-total').isVisible(), false, 'no resumo o total fica na tela');

    await pagina.click('#voltar-passo');
    assert.equal(await passoVisivel(), '3');
  });

  it('o topo mostra o nome do passo, a contagem e uma barra de progresso que cabe na tela', async () => {
    await pagina.setViewportSize({ width: 320, height: 640 });
    await irParaPasso(PASSO.PLANTAS);
    assert.equal(await texto('#titulo-tela'), 'Plantas');
    assert.equal(await texto('#contagem-passo'), '3 de 5');
    const barra = pagina.locator('#passos ol');
    assert.ok(await barra.evaluate((ol) => ol.scrollWidth <= ol.clientWidth), 'nenhum passo sai da barra');
  });

  it('"Corrigir medidas" no resumo volta ao terreno', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('[data-passo="4"] [data-ir-passo="0"]');
    assert.equal(await passoVisivel(), '0');
  });

  it('as abas trocam a tela e o orçamento continua no passo em que parou', async () => {
    await irParaPasso(PASSO.EXTRAS);
    await irParaAba('salvos');
    assert.equal(await texto('#titulo-tela'), 'Orçamentos salvos');
    assert.equal(await pagina.locator('#passos').isVisible(), false);
    assert.equal(await pagina.locator('#barra-total').isVisible(), false);
    assert.ok(await pagina.locator('#busca').isVisible());

    await irParaAba('precos');
    assert.ok(await pagina.locator('#valor-minimo').isVisible());

    await irParaAba('orcamento');
    assert.equal(await passoVisivel(), String(PASSO.EXTRAS));
  });

  it('depois de recarregar volta para a mesma tela', async () => {
    await irParaPasso(PASSO.SERVICO);
    await recarregar();
    assert.equal(await passoVisivel(), '1');
  });
});

describe('cálculo do orçamento', () => {
  it('na primeira vez mostra um orçamento de exemplo', async () => {
    // 12 × 8 = 96 m² × R$ 1 × 1,3 (mato alto) = 124,80 + 20 de deslocamento
    await irParaPasso(PASSO.ENVIAR);
    assert.equal(await texto('#area-total'), '96 m²');
    assert.equal(await texto('#total'), 'R$ 144,80');
  });

  it('recalcula enquanto digita as medidas', async () => {
    await pagina.fill('#medida-0-0', '20');
    // 20 × 8 = 160 m² × 1,3 = 208 + 20
    assert.equal(await texto('#barra-area'), '160 m² · total');
    assert.equal(await texto('#barra-valor'), 'R$ 228,00');
  });

  it('serviço por planta pede a quantidade e soma no total', async () => {
    await irParaPasso(PASSO.SERVICO);
    await pagina.check('[data-servico="poda"]');
    await pagina.fill('#quantidade-poda', '3');
    assert.equal(await texto('#barra-valor'), 'R$ 234,80'); // 144,80 + 3 × 30
    assert.match(await mensagem(), /Podas \(3 plantas\)/);
  });

  it('botões − e + mudam a quantidade de plantas', async () => {
    await irParaPasso(PASSO.SERVICO);
    await pagina.check('[data-servico="poda"]');
    await pagina.click('[data-ajustar-quantidade="poda"][data-diferenca="1"]');
    await pagina.click('[data-ajustar-quantidade="poda"][data-diferenca="1"]');
    assert.equal(await pagina.inputValue('#quantidade-poda'), '3');
    await pagina.click('[data-ajustar-quantidade="poda"][data-diferenca="-1"]');
    assert.equal(await pagina.inputValue('#quantidade-poda'), '2');
    assert.equal(await texto('#barra-valor'), 'R$ 204,80'); // 144,80 + 2 × 30
  });

  it('soma várias partes do terreno e permite remover', async () => {
    await pagina.click('#adicionar-parte');
    await pagina.click('[data-acao="trocar-forma"][data-parte="1"][data-forma="triangulo"]');
    await pagina.fill('#medida-1-0', '4');
    await pagina.fill('#medida-1-1', '5');
    assert.equal(await texto('#barra-area'), '106 m² · total'); // 96 + 10
    assert.ok(await pagina.locator('#desenho polygon').count(), 'desenha o triângulo');

    await pagina.click('[data-acao="remover-parte"][data-parte="1"]');
    assert.equal(await texto('#barra-area'), '96 m² · total');
  });

  it('extras entram no total', async () => {
    await irParaPasso(PASSO.EXTRAS);
    await pagina.fill('#descarte', '15');
    assert.equal(await texto('#barra-valor'), 'R$ 159,80');
  });

  it('cobra o valor mínimo e avisa', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#novo');
    await pagina.fill('#medida-0-0', '5');
    await pagina.fill('#medida-0-1', '5');
    assert.equal(await texto('#barra-valor'), 'R$ 80,00');
    await irParaPasso(PASSO.ENVIAR);
    assert.ok(await pagina.locator('#aviso-minimo').isVisible());
  });
});

describe('ações do orçamento', () => {
  it('novo orçamento limpa tudo, volta ao terreno e pode ser desfeito', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.fill('#cliente', 'Dona Lúcia');
    await pagina.click('#novo');
    assert.equal(await passoVisivel(), '0');
    assert.equal(await pagina.inputValue('#cliente'), '');
    assert.equal(await texto('#barra-valor'), 'R$ 0,00');

    await pagina.click('#aviso button');
    assert.equal(await pagina.inputValue('#cliente'), 'Dona Lúcia');
    assert.equal(await texto('#barra-valor'), 'R$ 144,80');
  });

  it('copiar coloca a mensagem na área de transferência e salva no histórico', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#copiar');
    const copiado = await pagina.evaluate(() => navigator.clipboard.readText());
    // A área de transferência do Windows troca as quebras de linha por \r\n.
    assert.equal(copiado.replaceAll('\r\n', '\n'), await pagina.locator('#mensagem').inputValue());
    assert.equal(await pagina.locator('#lista-historico li').count(), 1);
  });

  it('Enviar PDF gera o arquivo, salva no histórico, e dá pra ver a mensagem antes', async () => {
    await irParaPasso(PASSO.ENVIAR);
    // Sem compartilhar arquivo (como num computador), o PDF é baixado.
    await pagina.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: () => false }));
    const [download] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#enviar-pdf')]);
    assert.match(download.suggestedFilename(), /^orcamento-[A-Z0-9]{6}\.pdf$/);
    const bytes = await readFile(await download.path());
    assert.equal(bytes.subarray(0, 4).toString(), '%PDF');
    assert.equal(await pagina.locator('#lista-historico li').count(), 1);

    assert.equal(await pagina.locator('#mensagem').isVisible(), false, 'começa escondida');
    await pagina.click('#detalhes-mensagem summary');
    assert.ok(await pagina.locator('#mensagem').isVisible());
  });

  it('o que está sendo preenchido continua lá depois de recarregar', async () => {
    await pagina.fill('#medida-0-0', '10');
    await irParaPasso(PASSO.ENVIAR);
    await pagina.fill('#cliente', 'Seu João');
    await recarregar();
    assert.equal(await pagina.inputValue('#cliente'), 'Seu João');
    assert.equal(await texto('#area-total'), '80 m²');
  });
});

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

describe('preços', () => {
  it('Pix e telefone aparecem na mensagem', async () => {
    await irParaAba('conta');
    await pagina.fill('#pix', 'cris@pix.com');
    await pagina.fill('#telefone', '(51) 99999-0000');
    const conteudo = await mensagem();
    assert.match(conteudo, /Pix: cris@pix\.com/);
    assert.match(conteudo, /Contato: \(51\) 99999-0000/);
  });

  it('mudar o preço muda o total', async () => {
    await irParaAba('precos');
    await pagina.fill('[data-preco-do-servico="0"]', '2');
    assert.equal(await texto('#total'), 'R$ 269,60'); // 96 × 2 × 1,3 + 20
  });

  it('preços ficam salvos depois de recarregar', async () => {
    await irParaAba('precos');
    await pagina.fill('#valor-minimo', '500');
    await recarregar();
    await irParaAba('orcamento');
    assert.equal(await texto('#barra-valor'), 'R$ 500,00');
  });
});

describe('números digitados como no Brasil', () => {
  /** Digita tecla por tecla, como no celular (o fill() do teste pularia o problema do campo). */
  async function digitar(seletor, conteudo) {
    await pagina.fill(seletor, '');
    await pagina.click(seletor);
    await pagina.keyboard.type(conteudo);
  }

  it('vírgula decimal na medida: 12,5 × 8 = 100 m²', async () => {
    await digitar('#medida-0-0', '12,5');
    assert.equal(await pagina.inputValue('#medida-0-0'), '12,5', 'a vírgula não some');
    assert.equal(await texto('#barra-area'), '100 m² · total');
  });

  it('deslocamento com milhar e centavos', async () => {
    await irParaPasso(PASSO.EXTRAS);
    await digitar('#deslocamento', '1.200,50');
    assert.equal(await texto('#barra-valor'), 'R$ 1.325,30'); // 124,80 + 1.200,50
  });

  it('preço com vírgula na tabela de preços aparece e calcula certo', async () => {
    await irParaAba('precos');
    assert.equal(await pagina.inputValue('[data-preco-do-servico="1"]'), '1,5');
    await digitar('[data-preco-do-servico="0"]', '1,25');
    await irParaAba('orcamento');
    assert.equal(await texto('#barra-valor'), 'R$ 176,00'); // 96 × 1,25 × 1,3 + 20
  });
});

describe('foco do teclado e leitor de tela', () => {
  it('depois de entrar, o foco vai para o título da tela', async () => {
    await contexto.close();
    pagina = await abrirApp(COMPUTADOR, { entrar: false });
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
    contexto = await navegador.newContext({ viewport: CELULAR });
    await contexto.route(/fonts\.(googleapis|gstatic)\.com/, (rota) => rota.abort());
    await usarFirebaseFalso(contexto);
    pagina = await contexto.newPage();
    errosNaPagina = [];
    pagina.on('pageerror', (erro) => errosNaPagina.push(erro.message));
    await pagina.goto(enderecoDoApp);
    await esperarApp(pagina);
    await fazerLogin();
    await esperarTransicao();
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

describe('voltar do celular (botão/gesto de voltar)', () => {
  it('volta um passo por vez, e avançar de novo funciona', async () => {
    await pagina.click('#proximo-passo');
    await pagina.click('#proximo-passo');
    assert.equal(await passoVisivel(), '2');
    await pagina.goBack();
    await esperarTransicao();
    assert.equal(await passoVisivel(), '1');
    await pagina.goBack();
    await esperarTransicao();
    assert.equal(await passoVisivel(), '0');
    await pagina.goForward();
    await esperarTransicao();
    assert.equal(await passoVisivel(), '1');
  });

  it('de uma aba, voltar leva para a tela anterior em vez de fechar o app', async () => {
    await irParaPasso(PASSO.EXTRAS);
    await irParaAba('salvos');
    await pagina.goBack();
    await esperarTransicao();
    assert.equal(await texto('#titulo-tela'), 'Extras');
    assert.equal(await passoVisivel(), String(PASSO.EXTRAS));
  });
});

describe('copiar chave Pix', () => {
  it('o botão só aparece com Pix configurado e copia só a chave', async () => {
    await irParaPasso(PASSO.ENVIAR);
    assert.equal(await pagina.locator('#copiar-pix').isVisible(), false, 'sem Pix, sem botão');
    await irParaAba('conta');
    await pagina.fill('#pix', 'cris@pix.com');
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#copiar-pix');
    assert.equal(await pagina.evaluate(() => navigator.clipboard.readText()), 'cris@pix.com');
    assert.match(await texto('#aviso'), /Chave Pix copiada/);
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

describe('link para o cliente aprovar', () => {
  /** Prepara um orçamento com nome, telefone e Pix e devolve o link que vai na mensagem. */
  async function pegarLink(cliente = 'Dona Lúcia') {
    await irParaAba('conta');
    await pagina.fill('#telefone', '(51) 99999-0000');
    await pagina.fill('#pix', 'cris@pix.com');
    await irParaPasso(PASSO.ENVIAR);
    await pagina.fill('#cliente', cliente);
    const linha = (await mensagem()).split('\n').find((parte) => parte.includes('#ver='));
    assert.ok(linha, 'a mensagem leva o link');
    return linha;
  }

  /** Abre o link num navegador "do cliente" (sem nada salvo, sem login). */
  async function abrirComoCliente(link) {
    const contextoDoCliente = await navegador.newContext({ viewport: CELULAR, serviceWorkers: 'block' });
    await contextoDoCliente.route(/fonts\.(googleapis|gstatic)\.com/, (rota) => rota.abort());
    const paginaDoCliente = await contextoDoCliente.newPage();
    const erros = [];
    paginaDoCliente.on('pageerror', (erro) => erros.push(erro.message));
    await paginaDoCliente.goto(link);
    await paginaDoCliente.waitForFunction(() => document.documentElement.dataset.pronto === 'cliente');
    return { contextoDoCliente, paginaDoCliente, erros };
  }

  it('o cliente vê o orçamento, sem login, e o Aprovar vai pro WhatsApp do Cristiano com o código', async () => {
    const link = await pegarLink();
    const codigo = (await mensagem()).match(/Orçamento nº ([A-Z0-9]{6})/)?.[1];
    const { contextoDoCliente, paginaDoCliente, erros } = await abrirComoCliente(link);

    assert.equal(await paginaDoCliente.locator('#tela-login').isVisible(), false);
    const pagina2 = await paginaDoCliente.locator('#tela-cliente').innerText();
    assert.match(pagina2, /Para Dona Lúcia/);
    assert.match(pagina2, /Corte de grama/);
    assert.doesNotMatch(pagina2, /Válido até/);
    assert.equal((await paginaDoCliente.locator('#total-cliente').innerText()).replace(/\u00a0/g, ' '), 'R$ 144,80');

    const aprovar = await paginaDoCliente.getAttribute('#aprovar', 'href');
    assert.ok(aprovar?.startsWith('https://wa.me/5551999990000?text='));
    assert.match(decodeURIComponent(aprovar.split('text=')[1]), new RegExp(`Aprovo o orçamento ${codigo}`));

    const salvoNoCliente = await paginaDoCliente.evaluate(() => Object.keys(localStorage));
    assert.deepEqual(salvoNoCliente, [], 'abrir o link não grava nada no celular do cliente');
    assert.deepEqual(erros, []);
    await contextoDoCliente.close();
  });

  it('nome com HTML aparece como texto, sem executar nada', async () => {
    const link = await pegarLink('<img src=x onerror="window.invadido=1">');
    const { contextoDoCliente, paginaDoCliente } = await abrirComoCliente(link);
    assert.match(await paginaDoCliente.locator('.cliente-para').innerText(), /<img src=x/);
    assert.equal(await paginaDoCliente.evaluate(() => 'invadido' in window), false);
    await contextoDoCliente.close();
  });

  it('link quebrado mostra um aviso em vez do app', async () => {
    const { contextoDoCliente, paginaDoCliente } = await abrirComoCliente(`${enderecoDoApp}#ver=quebrado`);
    assert.match(await paginaDoCliente.locator('#tela-cliente').innerText(), /Não deu para abrir este orçamento/);
    assert.equal(await paginaDoCliente.locator('#tela-login').isVisible(), false);
    await contextoDoCliente.close();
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

describe('catálogo de plantas e materiais', () => {
  /** Preço de um item do catálogo na aba Preços (a categoria abre se precisar). */
  async function definirPreco(id, preco) {
    await irParaAba('precos');
    const campo = pagina.locator(`[data-preco-do-item="${id}"]`);
    if (!(await campo.isVisible())) {
      await campo.locator('xpath=ancestor::details').locator('summary').click();
    }
    await campo.fill(preco);
  }

  /** Toca + (ou −) num item, abrindo a categoria se estiver fechada. */
  async function tocar(id, diferenca = 1) {
    const botao = pagina.locator(`[data-mudar-item="${id}"][data-diferenca="${diferenca}"]`);
    if (!(await botao.isVisible())) await botao.locator('xpath=ancestor::details').locator('summary').click();
    await botao.click();
  }

  it('tem o passo Plantas entre Serviço e Extras, com as 5 categorias', async () => {
    await pagina.click('#proximo-passo');
    await pagina.click('#proximo-passo');
    assert.equal(await texto('#titulo-plantas'), 'Vai plantar ou levar material?');
    assert.equal(await pagina.locator('#catalogo-orcamento details').count(), 5);
    assert.match(await texto('#escolhidos'), /Nada escolhido/);
  });

  it('o primeiro + numa grama usa a área medida; com preço, entra no total', async () => {
    await definirPreco('grama-esmeralda', '12,50');
    await irParaPasso(PASSO.PLANTAS);
    await tocar('grama-esmeralda');
    assert.equal(await pagina.inputValue('[data-quantidade-item="grama-esmeralda"]'), '96');
    assert.equal(await texto('#barra-valor'), 'R$ 1.344,80'); // 144,80 + 96 × 12,50
    assert.match(await texto('#escolhidos'), /Grama-esmeralda \(96 m²\)\s*R\$ 1\.200,00/);
  });

  it('item sem preço sai "a combinar" no resumo, na mensagem e na página do cliente', async () => {
    await irParaPasso(PASSO.PLANTAS);
    await tocar('casca-de-pinus');
    await tocar('casca-de-pinus');
    await irParaPasso(PASSO.ENVIAR);
    assert.match(await texto('#detalhamento'), /Casca de pinus \(2 sacos\)\s*a combinar/);
    assert.match(await mensagem(), /\*Produtos:\*\nCasca de pinus \(2 sacos\): a combinar/);
    assert.equal(await texto('#total'), 'R$ 144,80', 'sem preço não muda o total');
  });

  it('digitar a quantidade funciona, e − até zero tira do orçamento', async () => {
    await definirPreco('agapanto', '15');
    await irParaPasso(PASSO.PLANTAS);
    const campo = '[data-quantidade-item="agapanto"]';
    await pagina.locator(campo).locator('xpath=ancestor::details').locator('summary').click();
    await pagina.fill(campo, '3');
    assert.equal(await texto('#barra-valor'), 'R$ 189,80'); // 144,80 + 3 × 15
    await tocar('agapanto', -1);
    await tocar('agapanto', -1);
    await tocar('agapanto', -1);
    assert.equal(await texto('#barra-valor'), 'R$ 144,80');
    assert.match(await texto('#escolhidos'), /Nada escolhido/);
  });

  it('busca sem acento encontra a espécie', async () => {
    await irParaPasso(PASSO.PLANTAS);
    await pagina.fill('#busca-catalogo', 'moreia');
    assert.equal(await pagina.locator('.item-catalogo').count(), 1);
    assert.match(await texto('#catalogo-orcamento'), /Moréia/);
  });

  it('o que foi escolhido fica salvo e volta ao reabrir o orçamento', async () => {
    await definirPreco('agapanto', '15');
    await irParaPasso(PASSO.PLANTAS);
    await tocar('agapanto');
    await tocar('agapanto');
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('#salvar');
    await pagina.click('#novo');
    await irParaAba('salvos');
    await pagina.click('[data-acao="abrir"]');
    assert.match(await texto('#detalhamento'), /Agapanto \(2 mudas\)\s*R\$ 30,00/);
    await recarregar();
    assert.match(await texto('#detalhamento'), /Agapanto \(2 mudas\)/);
  });

  it('a categoria mostra quantos itens já têm preço enquanto digita', async () => {
    await definirPreco('agapanto', '15');
    assert.match(await texto('details:has([data-preco-do-item="agapanto"]) summary'), /3 de 12 com preço/);
  });
});

describe('celular', () => {
  beforeEach(async () => {
    await contexto.close();
    pagina = await abrirApp(CELULAR);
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
      pagina = await abrirApp(tamanho);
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
      pagina = await abrirApp(CELULAR, { entrar: false });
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
