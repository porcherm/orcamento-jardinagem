/**
 * Tela de login. Por enquanto só visual: "Entrar" abre o app sem conferir senha.
 * Quando houver servidor (etapa de backend do roadmap), a verificação entra em aoEntrar.
 *
 * Fica "logado" até fechar o navegador (sessionStorage), então recarregar a página não pede login de novo.
 */
const CHAVE_DA_SESSAO = 'orcamento-jardinagem:entrou';

/** Partes do app que ficam inacessíveis (nem por Tab, nem por leitor de tela) enquanto o login aparece. */
const PARTES_DO_APP = ['.topo', '#passos', '.conteudo', '.rodape'];

function lerSessao() {
  try {
    return sessionStorage.getItem(CHAVE_DA_SESSAO) === 'sim';
  } catch {
    return false;
  }
}

function apagarSessao() {
  try {
    sessionStorage.removeItem(CHAVE_DA_SESSAO);
  } catch {
    // Sem sessionStorage não há sessão para apagar.
  }
}

function gravarSessao() {
  try {
    sessionStorage.setItem(CHAVE_DA_SESSAO, 'sim');
  } catch {
    // Sem sessionStorage (modo privado antigo): só vai pedir login de novo ao recarregar.
  }
}

/** @param {boolean} visivel */
function mostrarLogin(visivel) {
  const telaDeLogin = /** @type {HTMLElement} */ (document.getElementById('tela-login'));
  telaDeLogin.hidden = !visivel;
  document.body.classList.toggle('no-login', visivel);
  PARTES_DO_APP.forEach((seletor) => {
    const parte = /** @type {HTMLElement|null} */ (document.querySelector(seletor));
    if (parte) parte.inert = visivel;
  });
}

/** Volta para a tela de login. Os dados salvos no aparelho continuam lá. */
export function sair() {
  apagarSessao();
  mostrarLogin(true);
  document.getElementById('login-usuario')?.focus();
}

export function iniciarLogin() {
  const formulario = /** @type {HTMLFormElement} */ (document.getElementById('form-login'));
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    gravarSessao();
    mostrarLogin(false);
    window.scrollTo({ top: 0 });
    document.getElementById('titulo-tela')?.focus({ preventScroll: true });
  });

  // Sem foco automático: no celular abriria o teclado por cima da tela.
  mostrarLogin(!lerSessao());
}
