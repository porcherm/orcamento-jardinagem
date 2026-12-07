/**
 * Firebase: login com Google (Authentication) e banco de dados (Firestore).
 * A biblioteca vem direto do servidor da Google (o projeto não usa empacotador) e só é
 * baixada quando o app abre: a página do cliente (#ver=) não precisa dela.
 */

import { criarNuvem } from './nuvem.js';

/** Ao trocar a versão, troque também em ARQUIVOS_DA_FIREBASE no sw.js. */
const ENDERECO_DA_BIBLIOTECA = 'https://www.gstatic.com/firebasejs/13.4.0';

/** Estes valores identificam o projeto e são públicos: não são senha. */
const CONFIGURACAO = {
  apiKey: 'AIzaSyARWFFeZDbT4z_0pRkRIEyW43k0s1i0bGQ',
  authDomain: 'cristiano-jardinagens.firebaseapp.com',
  projectId: 'cristiano-jardinagens',
  storageBucket: 'cristiano-jardinagens.firebasestorage.app',
  messagingSenderId: '322546301185',
  appId: '1:322546301185:web:6a942b675fc7a68f644300',
};

/** @typedef {{uid: string, email: string|null}} Usuario */

export async function carregarAutenticacao() {
  const [{ initializeApp }, biblioteca] = await Promise.all([
    import(`${ENDERECO_DA_BIBLIOTECA}/firebase-app.js`),
    import(`${ENDERECO_DA_BIBLIOTECA}/firebase-auth.js`),
  ]);
  const app = initializeApp(CONFIGURACAO);
  const auth = biblioteca.getAuth(app);
  auth.languageCode = 'pt-BR';
  const google = new biblioteca.GoogleAuthProvider();
  // Sempre pergunta qual conta usar, para dar para trocar de conta depois de sair.
  google.setCustomParameters({ prompt: 'select_account' });

  return {
    /** @param {(usuario: Usuario|null) => void} aoMudar */
    observarUsuario: (aoMudar) => biblioteca.onAuthStateChanged(auth, aoMudar),
    entrar: () => biblioteca.signInWithPopup(auth, google),
    sair: () => biblioteca.signOut(auth),
    /** @param {string} uid */
    abrirNuvem: async (uid) => {
      const firestore = await import(`${ENDERECO_DA_BIBLIOTECA}/firebase-firestore.js`);
      return criarNuvem(firestore, firestore.getFirestore(app), uid);
    },
  };
}
