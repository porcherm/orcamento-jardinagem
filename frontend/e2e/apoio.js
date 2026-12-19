/**
 * Peças em comum dos testes de ponta a ponta (Playwright): o servidor local, o navegador, a página
 * de cada teste e os gestos que a pessoa faria (entrar, trocar de passo, trocar de aba).
 *
 * Cada arquivo *.e2e.js chama `registrarGanchos()` uma vez, no topo. `pagina`, `contexto` e os outros
 * são exportados como variáveis vivas: valem sempre o do teste que está rodando.
 */
import { after, afterEach, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { criarServidor } from '../../scripts/servidor.js';
import { usarFirebaseFalso } from './firebase-falso.js';

export const CELULAR = { width: 390, height: 844 };
export const COMPUTADOR = { width: 1200, height: 900 };
export const PASSO = { TERRENO: 0, SERVICO: 1, PLANTAS: 2, EXTRAS: 3, ENVIAR: 4 };

/** @type {import('node:http').Server} */
let servidor;
/** @type {import('playwright').Browser} */
export let navegador;
/** @type {import('playwright').BrowserContext} */
export let contexto;
/** @type {import('playwright').Page} */
export let pagina;
/** @type {string[]} */
export let errosNaPagina;
export let enderecoDoApp = '';

/** Liga o servidor e o navegador, e confere depois de cada teste que a página não teve erro de JavaScript. */
export function registrarGanchos() {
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
    await abrirApp(COMPUTADOR);
  });

  afterEach(async () => {
    await contexto?.close();
    assert.deepEqual(errosNaPagina, [], 'A página não deve ter erros de JavaScript');
  });
}

/**
 * Cada teste começa num navegador "limpo" (sem nada salvo) e já passa pelo login.
 * Deixa `contexto` e `pagina` prontos para o teste e devolve a página.
 * @param {{width: number, height: number}} tamanhoDaTela
 * @param {{entrar?: boolean, serviceWorkers?: 'block'|'allow'}} [opcoes]
 */
export async function abrirApp(tamanhoDaTela, { entrar = true, serviceWorkers = 'block' } = {}) {
  contexto = await navegador.newContext({
    viewport: tamanhoDaTela,
    serviceWorkers,
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  // As fontes do Google não importam pro teste e deixariam ele dependente da internet.
  await contexto.route(/fonts\.(googleapis|gstatic)\.com/, (rota) => rota.abort());
  await usarFirebaseFalso(contexto);
  pagina = await contexto.newPage();
  errosNaPagina = [];
  pagina.on('pageerror', (erro) => errosNaPagina.push(erro.message));
  // A política de segurança (CSP do firebase.json) bloqueia em silêncio: aqui isso vira falha do teste.
  pagina.on('console', (mensagemDoConsole) => {
    if (/Content.Security.Policy/i.test(mensagemDoConsole.text())) errosNaPagina.push(mensagemDoConsole.text());
  });
  await pagina.goto(enderecoDoApp);
  await esperarApp(pagina);
  if (entrar) {
    await fazerLogin(pagina);
    await esperarTransicao(pagina);
  }
  return pagina;
}

/** Na tela inicial, toca em Entrar e escolhe quem vai usar. */
export async function escolherPerfil(perfil, umaPagina = pagina) {
  await umaPagina.click('#entrar');
  await umaPagina.click(`#perfil-${perfil}`);
}

/** Entra como Cristiano pela primeira vez no aparelho: escolhe, digita e-mail e senha. */
export async function fazerLogin(umaPagina = pagina, email = 'teste@exemplo.com', senha = 'segredo') {
  if (!(await umaPagina.locator('#form-login').isVisible())) await escolherPerfil('cristiano', umaPagina);
  await umaPagina.fill('#login-email', email);
  await umaPagina.fill('#login-senha', senha);
  await umaPagina.click('#entrar-conta');
}

/** A troca de aba e a entrada no app mudam a tela um quadro depois, dentro de uma View Transition. */
export const esperarTransicao = (umaPagina = pagina) =>
  umaPagina.waitForFunction(() => !document.documentElement.dataset.transicao);

/** Espera o main.js terminar de montar a tela (ele carrega depois do inicio.js). */
export const esperarApp = (umaPagina) =>
  umaPagina.waitForFunction(
    () =>
      document.documentElement.dataset.pronto === 'app' &&
      document.getElementById('tela-login')?.dataset.estado !== 'carregando',
  );

/** Recarrega a página e espera o app ficar pronto. */
export async function recarregar() {
  await pagina.reload();
  await esperarApp(pagina);
}

/** Texto do elemento, trocando o espaço especial que o Intl coloca depois do "R$". */
export async function texto(seletor) {
  return (await pagina.locator(seletor).innerText()).replace(/\u00a0/g, ' ');
}

export const mensagem = async () => (await pagina.locator('#mensagem').inputValue()).replace(/\u00a0/g, ' ');

/** Clica no passo pela barra de passos, como o usuário faria. */
export async function irParaPasso(passo) {
  // Em Salvos/Preços a barra de passos some: primeiro volta para a aba Orçamento, como a pessoa faria.
  if (!(await pagina.locator('#passos').isVisible())) await irParaAba('orcamento');
  await pagina.click(`#passos [data-ir-passo="${passo}"]`);
}

export async function irParaAba(aba) {
  // No computador as abas ficam no menu flutuante: abre o menu antes, como a pessoa faria.
  const menu = pagina.locator('#abrir-menu');
  if ((await menu.isVisible()) && (await menu.getAttribute('aria-expanded')) !== 'true') await menu.click();
  await pagina.click(`.abas [data-aba="${aba}"]`);
  await esperarTransicao();
  await esperarContagem();
}

/** Durante a contagem o número tem dois spans; no fim volta a ser só texto. */
export const esperarContagem = () =>
  pagina.waitForFunction(() => !document.querySelector('#barra-valor > span, [data-numero] > span'));

/** Qual seção de passo está aparecendo agora. */
export const passoVisivel = () => pagina.locator('[data-passo]:visible').getAttribute('data-passo');
