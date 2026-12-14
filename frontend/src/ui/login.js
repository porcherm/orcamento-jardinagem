/**
 * Tela inicial: o botão "Entrar" mostra quem pode usar o app.
 * - Cristiano: os dados da conta dele na Firebase. A senha é pedida só na primeira vez em cada aparelho.
 * - Visitante: usa o app sem conta, com dados só deste aparelho.
 *
 * O que protege os dados na nuvem são as regras do servidor (firestore.rules), não esta tela.
 */
import { carregarAutenticacao } from '../infra/firebase.js';
import { gravarPerfil, lerPerfil } from '../infra/conta.js';
import { comTransicao } from './transicoes.js';

/** Partes do app que ficam inacessíveis (nem por Tab, nem por leitor de tela) enquanto o login aparece. */
const PARTES_DO_APP = ['.topo', '#passos', '.conteudo', '.rodape'];

/** Erros que são só a pessoa desistindo: não precisam de aviso. */
const DESISTENCIAS = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'];

const E_MAIL_OU_SENHA_ERRADOS = 'E-mail ou senha incorretos.';

const MENSAGENS_DE_ERRO = {
  'auth/invalid-credential': E_MAIL_OU_SENHA_ERRADOS,
  'auth/wrong-password': E_MAIL_OU_SENHA_ERRADOS,
  'auth/user-not-found': E_MAIL_OU_SENHA_ERRADOS,
  'auth/invalid-email': 'Esse e-mail não parece certo. Confira e tente de novo.',
  'auth/user-disabled': 'Esta conta foi desativada.',
  'auth/too-many-requests': 'Muitas tentativas. Espere alguns minutos e tente de novo.',
  'auth/operation-not-allowed': 'Login com e-mail e senha ainda não está ativado na Firebase.',
  'auth/network-request-failed': 'Sem internet. Conecte e tente de novo.',
  'auth/unauthorized-domain': 'Este endereço ainda não está liberado para login na Firebase.',
};

/** @type {Awaited<ReturnType<typeof carregarAutenticacao>>|null} */
let autenticacao = null;
/** @type {import('../infra/firebase.js').Usuario|null|undefined} undefined: a Firebase não respondeu. */
let conectado;
/** A pessoa mandou a senha e está esperando o app abrir. */
let enviouASenha = false;

/**
 * @typedef {Object} Ganchos
 * @property {(uid: string|null) => boolean} aoEntrar  uid null: visitante. false: não abrir (vai recarregar)
 * @property {(abrirNuvem: () => Promise<import('../app/sincronizador.js').Nuvem>) => void} aoConectar
 * @property {() => void} aoSair
 */

/** @type {Ganchos} */
let ganchos;

const elemento = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const botao = (id) => /** @type {HTMLButtonElement} */ (elemento(id));
const campo = (id) => /** @type {HTMLInputElement} */ (elemento(id));

/** @param {'inicio'|'perfis'|'senha'|null} passo  null: só o spinner */
function mostrarPasso(passo) {
  elemento('login-inicio').hidden = passo !== 'inicio';
  elemento('login-perfis').hidden = passo !== 'perfis';
  elemento('form-login').hidden = passo !== 'senha';
  mostrarErro('');
}

/**
 * @param {'fora'|'entrando'|'dentro'} estado
 */
function definirEstado(estado) {
  elemento('tela-login').dataset.estado = estado;
  elemento('login-carregando').textContent = estado === 'entrando' ? 'Entrando…' : '';
  botao('entrar-conta').disabled = estado === 'entrando';
}

function mostrarErro(mensagem) {
  elemento('login-erro').textContent = mensagem;
}

/** @param {boolean} visivel */
function mostrarLogin(visivel) {
  elemento('tela-login').hidden = !visivel;
  document.body.classList.toggle('no-login', visivel);
  PARTES_DO_APP.forEach((seletor) => {
    const parte = /** @type {HTMLElement|null} */ (document.querySelector(seletor));
    if (parte) parte.inert = visivel;
  });
}

function abrirOApp() {
  mostrarLogin(false);
  window.scrollTo({ top: 0 });
  elemento('titulo-tela').focus({ preventScroll: true });
}

/** @param {boolean} porToque só revela com o círculo quem acabou de tocar num botão */
function abrir(porToque) {
  if (porToque) comTransicao('revelar', abrirOApp);
  else mostrarLogin(false);
}

/**
 * @param {string} texto
 * @param {boolean} ehCristiano
 */
function mostrarConta(texto, ehCristiano) {
  elemento('conta-email').textContent = texto;
  elemento('desconectar').hidden = !ehCristiano;
}

/**
 * @param {import('../infra/firebase.js').Usuario} usuario
 * @param {boolean} porToque
 */
function entrarComoCristiano(usuario, porToque) {
  // Grava antes: se a página recarregar para trocar de dados, volta já dentro.
  gravarPerfil('cristiano');
  if (!ganchos.aoEntrar(usuario.uid)) return;
  ganchos.aoConectar(() => /** @type {NonNullable<typeof autenticacao>} */ (autenticacao).abrirNuvem(usuario.uid));
  const email = usuario.email ? ` (${usuario.email})` : '';
  mostrarConta(`Você está como Cristiano${email}. Os dados ficam salvos na conta e neste aparelho.`, true);
  abrir(porToque);
}

/** @param {boolean} porToque */
function entrarComoVisitante(porToque) {
  gravarPerfil('visitante');
  if (!ganchos.aoEntrar(null)) return;
  ganchos.aoSair();
  mostrarConta('Você está como Visitante. Os dados ficam só neste aparelho.', false);
  abrir(porToque);
}

/** @param {import('../infra/firebase.js').Usuario|null} usuario */
function aoMudarUsuario(usuario) {
  conectado = usuario;
  const perfil = lerPerfil();
  const porToque = enviouASenha;
  enviouASenha = false;
  definirEstado(usuario ? 'dentro' : 'fora');
  botao('perfil-cristiano').disabled = false;
  // A senha nunca fica no campo depois de entrar ou sair.
  campo('login-senha').value = '';
  if (usuario && (porToque || perfil === 'cristiano')) entrarComoCristiano(usuario, porToque);
  else if (perfil === 'cristiano') {
    // A sessão acabou (conta desativada ou senha trocada): pede a senha de novo.
    ganchos.aoSair();
    mostrarLogin(true);
    mostrarPasso('senha');
  }
}

/** O círculo que revela o app nasce no centro do botão tocado. */
function guardarOrigemDoCirculo(id) {
  const { left, top, width, height } = botao(id).getBoundingClientRect();
  document.documentElement.style.setProperty('--origem', `${left + width / 2}px ${top + height / 2}px`);
}

function tocarEmCristiano() {
  guardarOrigemDoCirculo('perfil-cristiano');
  if (conectado) entrarComoCristiano(conectado, true);
  else {
    mostrarPasso('senha');
    campo('login-email').focus();
  }
}

function tocarEmVisitante() {
  guardarOrigemDoCirculo('perfil-visitante');
  entrarComoVisitante(true);
}

/** @param {SubmitEvent} evento */
async function enviarSenha(evento) {
  evento.preventDefault();
  if (!autenticacao || botao('entrar-conta').disabled) return;
  const email = campo('login-email').value.trim();
  const senha = campo('login-senha').value;
  if (!email || !senha) {
    mostrarErro('Digite o e-mail e a senha.');
    campo(email ? 'login-senha' : 'login-email').focus();
    return;
  }
  mostrarErro('');
  enviouASenha = true;
  guardarOrigemDoCirculo('entrar-conta');
  definirEstado('entrando');
  try {
    await autenticacao.entrar(email, senha);
  } catch (erro) {
    enviouASenha = false;
    definirEstado('fora');
    const codigo = /** @type {{code?: string}} */ (erro).code ?? '';
    if (DESISTENCIAS.includes(codigo)) return;
    mostrarErro(MENSAGENS_DE_ERRO[codigo] ?? 'Não deu para entrar. Tente de novo.');
  }
}

/** Volta para a tela inicial. A conta continua conectada e os dados continuam no aparelho. */
export function sair() {
  gravarPerfil(null);
  ganchos.aoSair();
  mostrarLogin(true);
  mostrarPasso('inicio');
  botao('entrar').focus();
}

/** Para aparelho emprestado ou trocado: o Cristiano vai precisar da senha de novo. */
export async function desconectar() {
  sair();
  await autenticacao?.sair();
}

function ligarBotoes() {
  const irPara = (passo, foco) => () => {
    mostrarPasso(passo);
    botao(foco).focus();
  };
  botao('entrar').addEventListener('click', irPara('perfis', 'perfil-visitante'));
  botao('voltar-inicio').addEventListener('click', irPara('inicio', 'entrar'));
  botao('voltar-perfis').addEventListener('click', irPara('perfis', 'perfil-visitante'));
  botao('perfil-cristiano').addEventListener('click', tocarEmCristiano);
  botao('perfil-visitante').addEventListener('click', tocarEmVisitante);
  elemento('form-login').addEventListener('submit', (evento) => enviarSenha(/** @type {SubmitEvent} */ (evento)));
}

/** @param {Ganchos} novosGanchos */
export async function iniciarLogin(novosGanchos) {
  ganchos = novosGanchos;
  const perfil = lerPerfil();
  mostrarLogin(true);
  // Quem já estava como Cristiano vê só o spinner até a Firebase confirmar a sessão.
  mostrarPasso(perfil === 'cristiano' ? null : 'inicio');
  ligarBotoes();
  if (perfil === 'visitante') entrarComoVisitante(false);
  try {
    autenticacao = await carregarAutenticacao();
    autenticacao.observarUsuario(aoMudarUsuario);
  } catch {
    definirEstado('fora');
    if (perfil === 'cristiano') mostrarPasso('inicio');
    mostrarErro('Não deu para carregar a conta do Cristiano. Confira a internet e recarregue a página.');
  }
}
