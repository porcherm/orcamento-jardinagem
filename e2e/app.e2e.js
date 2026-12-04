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
import { chromium } from 'playwright';
import { criarServidor } from '../scripts/servidor.js';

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
  const novaPagina = await contexto.newPage();
  errosNaPagina = [];
  novaPagina.on('pageerror', (erro) => errosNaPagina.push(erro.message));
  await novaPagina.goto(enderecoDoApp);
  // Espera o main.js desenhar o formulário.
  await novaPagina.waitForFunction(() => document.querySelector('#partes')?.childElementCount);
  if (entrar) await novaPagina.click('#entrar');
  return novaPagina;
}

/** Texto do elemento, trocando o espaço especial que o Intl coloca depois do "R$". */
async function texto(seletor) {
  return (await pagina.locator(seletor).innerText()).replace(/ /g, ' ');
}

const mensagem = async () => (await pagina.locator('#mensagem').inputValue()).replace(/ /g, ' ');

const PASSO = { TERRENO: 0, SERVICO: 1, EXTRAS: 2, ENVIAR: 3 };

/** Clica no passo pela barra de passos, como o usuário faria. */
async function irParaPasso(passo) {
  await pagina.click(`#passos [data-ir-passo="${passo}"]`);
}

async function irParaAba(aba) {
  await pagina.click(`.abas [data-aba="${aba}"]`);
}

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
    await pagina.fill('#login-usuario', 'cristiano');
    await pagina.press('#login-senha', 'Enter');
    assert.equal(await pagina.locator('#tela-login').isVisible(), false);
    assert.ok(await pagina.locator('#proximo-passo').isVisible());
    await pagina.reload();
    assert.equal(await pagina.locator('#tela-login').isVisible(), false);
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
    assert.equal(await passoVisivel(), '2');
    assert.match(await texto('#proximo-passo'), /Ver orçamento/);
    await pagina.click('#proximo-passo');
    assert.equal(await passoVisivel(), '3');
    assert.equal(await texto('#titulo-tela'), 'Orçamento pronto');
    assert.equal(await pagina.locator('#barra-total').isVisible(), false, 'no resumo o total fica na tela');

    await pagina.click('#voltar-passo');
    assert.equal(await passoVisivel(), '2');
  });

  it('"Corrigir medidas" no resumo volta ao terreno', async () => {
    await irParaPasso(PASSO.ENVIAR);
    await pagina.click('[data-passo="3"] [data-ir-passo="0"]');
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
    assert.equal(await passoVisivel(), '2');
  });

  it('depois de recarregar volta para a mesma tela', async () => {
    await irParaPasso(PASSO.SERVICO);
    await pagina.reload();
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
    assert.equal(copiado, await pagina.locator('#mensagem').inputValue());
    assert.equal(await pagina.locator('#lista-historico li').count(), 1);
  });

  it('o link do WhatsApp leva a mensagem, e dá pra ver a mensagem antes', async () => {
    await irParaPasso(PASSO.ENVIAR);
    const link = await pagina.getAttribute('#whatsapp', 'href');
    assert.ok(link?.startsWith('https://wa.me/?text='));
    assert.equal(decodeURIComponent(link.split('text=')[1]), await pagina.locator('#mensagem').inputValue());

    assert.equal(await pagina.locator('#mensagem').isVisible(), false, 'começa escondida');
    await pagina.click('#detalhes-mensagem summary');
    assert.ok(await pagina.locator('#mensagem').isVisible());
  });

  it('o que está sendo preenchido continua lá depois de recarregar', async () => {
    await pagina.fill('#medida-0-0', '10');
    await irParaPasso(PASSO.ENVIAR);
    await pagina.fill('#cliente', 'Seu João');
    await pagina.reload();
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
    assert.equal(await passoVisivel(), '3', 'abre direto no resumo, pronto pra reenviar');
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
    await irParaAba('precos');
    await pagina.fill('#pix', 'cris@pix.com');
    await pagina.fill('#telefone', '(51) 99999-0000');
    const conteudo = await mensagem();
    assert.match(conteudo, /Pix: cris@pix\.com/);
    assert.match(conteudo, /Contato: \(51\) 99999-0000/);
  });

  it('mudar o preço muda o total, e dá pra voltar ao padrão', async () => {
    await irParaAba('precos');
    await pagina.fill('[data-preco-do-servico="0"]', '2');
    assert.equal(await texto('#total'), 'R$ 269,60'); // 96 × 2 × 1,3 + 20
    await pagina.click('#restaurar-precos');
    assert.equal(await texto('#total'), 'R$ 144,80');
  });

  it('preços ficam salvos depois de recarregar', async () => {
    await irParaAba('precos');
    await pagina.fill('#valor-minimo', '500');
    await pagina.reload();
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
    await pagina.press('#login-senha', 'Enter');
    assert.equal(await pagina.evaluate(() => document.activeElement?.id), 'titulo-tela');
  });

  it('ao trocar de passo ou de aba, o foco vai para o título da tela nova', async () => {
    await pagina.click('#proximo-passo');
    assert.equal(await pagina.evaluate(() => document.activeElement?.id), 'titulo-servico');
    await irParaAba('salvos');
    assert.match(await pagina.evaluate(() => document.activeElement?.textContent ?? ''), /Todos os orçamentos/);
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
    pagina = await contexto.newPage();
    errosNaPagina = [];
    pagina.on('pageerror', (erro) => errosNaPagina.push(erro.message));
    await pagina.goto(enderecoDoApp);
    await pagina.evaluate(() => navigator.serviceWorker.ready);

    await contexto.setOffline(true);
    await pagina.reload();
    await pagina.click('#entrar');
    await pagina.fill('#medida-0-0', '20');
    assert.equal(await texto('#barra-valor'), 'R$ 228,00');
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
