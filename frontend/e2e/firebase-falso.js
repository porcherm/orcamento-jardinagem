/**
 * Firebase de mentira para os testes de ponta a ponta: não abre a janela de login nem usa a internet.
 * "Entrar" conecta na hora a conta digitada (só a senha "errada" é recusada), guardada no localStorage como a sessão de verdade.
 * O banco de mentira também fica no localStorage, e não confere regras de segurança.
 */
const APP_FALSO = 'export const initializeApp = () => ({});';

const AUTH_FALSO = `
const CHAVE = 'firebase-falso:usuario';
const ouvintes = [];
const atual = () => JSON.parse(localStorage.getItem(CHAVE));
const avisar = () => ouvintes.forEach((ouvinte) => ouvinte(atual()));
export const getAuth = () => ({});
export function onAuthStateChanged(auth, ouvinte) {
  ouvintes.push(ouvinte);
  queueMicrotask(() => ouvinte(atual()));
}
export async function signInWithEmailAndPassword(auth, email, senha) {
  if (senha === 'errada') throw Object.assign(new Error('senha errada'), { code: 'auth/invalid-credential' });
  localStorage.setItem(CHAVE, JSON.stringify({ uid: email.split('@')[0], email }));
  avisar();
}
export async function signOut() {
  localStorage.removeItem(CHAVE);
  avisar();
}
`;

const BANCO_FALSO = `
const CHAVE = 'firebase-falso:nuvem';
const ler = () => JSON.parse(localStorage.getItem(CHAVE) ?? '{}');
const ouvintes = new Set();
const gravar = (mudar) => {
  const banco = ler();
  mudar(banco);
  localStorage.setItem(CHAVE, JSON.stringify(banco));
  ouvintes.forEach((avisar) => avisar());
};
const metadata = { fromCache: false, hasPendingWrites: false };
export const getFirestore = () => ({});
export const doc = (_banco, ...partes) => ({ caminho: partes.join('/') });
export const collection = (_banco, ...partes) => ({ caminho: partes.join('/'), lista: true });
export async function setDoc({ caminho }, dados) {
  gravar((banco) => (banco[caminho] = dados));
}
export async function deleteDoc({ caminho }) {
  gravar((banco) => delete banco[caminho]);
}
export function onSnapshot({ caminho, lista }, _opcoes, aoReceber) {
  const avisar = () => {
    const banco = ler();
    const docs = Object.keys(banco)
      .filter((chave) => chave.startsWith(caminho + '/'))
      .map((chave) => ({ data: () => banco[chave] }));
    aoReceber(lista ? { metadata, docs } : { metadata, exists: () => caminho in banco, data: () => banco[caminho] });
  };
  ouvintes.add(avisar);
  queueMicrotask(avisar);
  return () => ouvintes.delete(avisar);
}
`;

const MODULOS = { 'firebase-app.js': APP_FALSO, 'firebase-auth.js': AUTH_FALSO, 'firebase-firestore.js': BANCO_FALSO };

/** Endereços da biblioteca da Firebase, para os testes interceptarem. */
export const BIBLIOTECA_DA_FIREBASE = 'https://www.gstatic.com/firebasejs/**';

/** @param {import('playwright').BrowserContext} contexto */
export async function usarFirebaseFalso(contexto) {
  await contexto.route(BIBLIOTECA_DA_FIREBASE, (rota) =>
    rota.fulfill({
      contentType: 'text/javascript',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: MODULOS[rota.request().url().split('/').pop() ?? ''],
    }),
  );
}
