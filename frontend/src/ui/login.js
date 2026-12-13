/**
 * Tela de login: o app só abre depois de entrar com e-mail e senha de uma conta criada na Firebase.
 * A Firebase guarda a sessão no aparelho, então só pede de novo depois de "Sair".
 *
 * O que protege os dados na nuvem são as regras do servidor (firestore.rules), não esta tela.
 */
import { carregarAutenticacao } from '../infra/firebase.js';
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
/** Só leva o foco para o app quando a pessoa acabou de tocar em "Entrar". */
let acabouDePedirParaEntrar = false;

/**
 * @typedef {Object} Ganchos
 * @property {(uid: string) => boolean} aoEntrar  false: não abrir o app (a página vai recarregar)
 * @property {(abrirNuvem: () => Promise<import('../app/sincronizador.js').Nuvem>) => void} aoConectar
 * @property {() => void} aoSair
 */

/** @type {Ganchos} */
let ganchos;

const elemento = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const botaoEntrar = () => /** @type {HTMLButtonElement} */ (elemento('entrar'));
const campo = (id) => /** @type {HTMLInputElement} */ (elemento(id));

function mostrarErro(mensagem) {
  elemento('login-erro').textContent = mensagem;
}

/**
 * O texto do spinner segue o estado da tela. O 'carregando' inicial já vem no index.html.
 * @param {'fora'|'entrando'|'dentro'} estado
 */
function definirEstado(estado) {
  elemento('tela-login').dataset.estado = estado;
  elemento('login-carregando').textContent = estado === 'entrando' ? 'Entrando…' : '';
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

/** @param {import('../infra/firebase.js').Usuario|null} usuario */
function aoMudarUsuario(usuario) {
  if (usuario && !ganchos.aoEntrar(usuario.uid)) return;
  if (usuario)
    ganchos.aoConectar(() => /** @type {NonNullable<typeof autenticacao>} */ (autenticacao).abrirNuvem(usuario.uid));
  else ganchos.aoSair();
  definirEstado(usuario ? 'dentro' : 'fora');
  elemento('conta-email').textContent = usuario?.email ? `Você entrou como ${usuario.email}.` : '';
  botaoEntrar().disabled = false;
  // A senha nunca fica no campo depois de entrar ou sair.
  campo('login-senha').value = '';
  // Só revela com o círculo quem acabou de tocar em "Entrar"; sessão salva abre direto.
  if (usuario && acabouDePedirParaEntrar) comTransicao('revelar', abrirOApp);
  else mostrarLogin(!usuario);
  acabouDePedirParaEntrar = false;
}

function abrirOApp() {
  mostrarLogin(false);
  window.scrollTo({ top: 0 });
  elemento('titulo-tela').focus({ preventScroll: true });
}

/** O círculo que revela o app nasce no centro do botão "Entrar". */
function guardarOrigemDoCirculo() {
  const { left, top, width, height } = botaoEntrar().getBoundingClientRect();
  document.documentElement.style.setProperty('--origem', `${left + width / 2}px ${top + height / 2}px`);
}

/** @param {SubmitEvent} evento */
async function entrar(evento) {
  evento.preventDefault();
  if (!autenticacao || botaoEntrar().disabled) return;
  const email = campo('login-email').value.trim();
  const senha = campo('login-senha').value;
  if (!email || !senha) {
    mostrarErro('Digite o e-mail e a senha.');
    campo(email ? 'login-senha' : 'login-email').focus();
    return;
  }
  mostrarErro('');
  acabouDePedirParaEntrar = true;
  guardarOrigemDoCirculo();
  definirEstado('entrando');
  botaoEntrar().disabled = true;
  try {
    await autenticacao.entrar(email, senha);
  } catch (erro) {
    acabouDePedirParaEntrar = false;
    definirEstado('fora');
    botaoEntrar().disabled = false;
    const codigo = /** @type {{code?: string}} */ (erro).code ?? '';
    if (DESISTENCIAS.includes(codigo)) return;
    mostrarErro(MENSAGENS_DE_ERRO[codigo] ?? 'Não deu para entrar. Tente de novo.');
  }
}

/** Volta para a tela de login. Os dados salvos no aparelho continuam lá. */
export async function sair() {
  await autenticacao?.sair();
  campo('login-email').focus();
}

/** @param {Ganchos} novosGanchos */
export async function iniciarLogin(novosGanchos) {
  ganchos = novosGanchos;
  // O app fica fechado até a Firebase dizer se já há alguém conectado.
  mostrarLogin(true);
  elemento('form-login').addEventListener('submit', (evento) => entrar(/** @type {SubmitEvent} */ (evento)));
  try {
    autenticacao = await carregarAutenticacao();
    autenticacao.observarUsuario(aoMudarUsuario);
  } catch {
    definirEstado('fora');
    mostrarErro('Não deu para carregar o login. Confira a internet e recarregue a página.');
  }
}
