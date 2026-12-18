/**
 * Liga o login à sincronização: quando o Cristiano entra, começa; ao sair ou entrar o visitante, para.
 */
import { escolherConta, escolherVisitante } from '../infra/conta.js';
import { iniciarLogin } from './login.js';

const AVISO_DE_FALHA = 'Não deu para sincronizar com a nuvem. Os dados continuam salvos neste aparelho.';

/**
 * @param {ReturnType<typeof import('../app/sincronizador.js').criarSincronizador>} sincronizador
 * @param {{mostrar: (texto: string) => void}} aviso
 * @param {() => void} [aoEntrou]  quem está usando o app já está definido (a tela pode mostrar o que é só do Cristiano)
 */
export function ligarNuvem(sincronizador, aviso, aoEntrou = () => {}) {
  iniciarLogin({
    // Devolve false quando a página vai recarregar para trocar de conta.
    aoEntrar: (uid) => {
      if (!(uid ? escolherConta(uid) : escolherVisitante())) {
        aoEntrou();
        return true;
      }
      window.location.reload();
      return false;
    },
    aoConectar: async (abrirNuvem) => {
      try {
        sincronizador.iniciar(await abrirNuvem());
      } catch {
        aviso.mostrar(AVISO_DE_FALHA);
      }
    },
    aoSair: () => sincronizador.parar(),
  });
}

/** @param {{mostrar: (texto: string) => void}} aviso */
export function criarAvisoDeFalha(aviso) {
  let jaAvisou = false;
  return () => {
    if (!jaAvisou) aviso.mostrar(AVISO_DE_FALHA);
    jaAvisou = true;
  };
}
