/**
 * Firebase de mentira para os testes de ponta a ponta: não abre a janela de login nem usa a internet.
 * "Entrar" conecta na hora uma conta de teste, guardada no localStorage como a sessão de verdade.
 */
const APP_FALSO = 'export const initializeApp = () => ({});';

const AUTH_FALSO = `
const CHAVE = 'firebase-falso:usuario';
const ouvintes = [];
const atual = () => JSON.parse(localStorage.getItem(CHAVE));
const avisar = () => ouvintes.forEach((ouvinte) => ouvinte(atual()));
export const getAuth = () => ({});
export class GoogleAuthProvider {
  setCustomParameters() {}
}
export function onAuthStateChanged(auth, ouvinte) {
  ouvintes.push(ouvinte);
  queueMicrotask(() => ouvinte(atual()));
}
export async function signInWithPopup() {
  localStorage.setItem(CHAVE, JSON.stringify({ email: 'teste@exemplo.com' }));
  avisar();
}
export async function signOut() {
  localStorage.removeItem(CHAVE);
  avisar();
}
`;

/** @param {import('playwright').BrowserContext} contexto */
export async function usarFirebaseFalso(contexto) {
  await contexto.route('https://www.gstatic.com/firebasejs/**', (rota) =>
    rota.fulfill({
      contentType: 'text/javascript',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: rota.request().url().endsWith('firebase-app.js') ? APP_FALSO : AUTH_FALSO,
    }),
  );
}
