/**
 * Lembretes da agenda na aba Conta: liga e desliga as notificações, escolhe a antecedência e, com o app aberto,
 * avisa dos compromissos que estão chegando. A preferência fica só neste aparelho (a permissão também é por aparelho).
 * Sem servidor não há aviso com o app fechado: para isso existe o alarme do calendário (.ics / Google Agenda).
 */
import { ANTECEDENCIAS, lembretesDevidos, normalizarPreferencias, registrarAvisados } from '../domain/lembretes.js';
import { CHAVES } from '../infra/armazenamento.js';
import { mostrarNotificacao, pedirPermissao, permissaoDasNotificacoes } from '../infra/notificacoes.js';

const UM_MINUTO = 60_000;

const TEXTOS_DO_ESTADO = {
  unsupported:
    'Este aparelho ou navegador não mostra notificações. Use o botão da Agenda para levar os compromissos ao calendário.',
  denied: 'O navegador bloqueou as notificações. Libere nas configurações do site para ligar os lembretes.',
  desligado: 'Desligados. Nenhuma notificação é mostrada.',
  ligado:
    'Ligados. O aviso aparece quando o app está aberto ou ao abrir. Com o app fechado, quem avisa é o alarme do calendário.',
};

/**
 * @param {import('./tela.js').Tela} tela
 * @param {{armazenamento: {ler: Function, gravar: Function},
 *   obterCompromissos: () => import('../domain/agenda.js').Compromisso[],
 *   aviso: {mostrar: (texto: string) => void}}} dependencias
 */
export function criarLembretes(tela, { armazenamento, obterCompromissos, aviso }) {
  let preferencias = normalizarPreferencias(armazenamento.ler(CHAVES.LEMBRETES, null));
  const gravar = () => armazenamento.gravar(CHAVES.LEMBRETES, preferencias);
  const permitido = () => permissaoDasNotificacoes() === 'granted';

  function estadoDoTexto() {
    const permissao = permissaoDasNotificacoes();
    if (permissao === 'unsupported' || permissao === 'denied') return permissao;
    return preferencias.ligado && permitido() ? 'ligado' : 'desligado';
  }

  function desenhar() {
    const estado = estadoDoTexto();
    tela.lembretesLigado.setAttribute('aria-checked', String(estado === 'ligado'));
    tela.lembretesAntecedencia.value = String(preferencias.antecedencia);
    tela.lembretesAntecedencia.disabled = estado !== 'ligado';
    tela.lembretesTexto.textContent = TEXTOS_DO_ESTADO[estado];
  }

  /** Mostra os lembretes que já estão na hora e anota quais foram, para não repetir. */
  async function verificar() {
    if (!preferencias.ligado || !permitido()) return;
    const devidos = lembretesDevidos(obterCompromissos(), preferencias);
    const enviados = [];
    for (const lembrete of devidos) {
      if (await mostrarNotificacao(lembrete)) enviados.push(lembrete.chave);
    }
    if (!enviados.length) return;
    preferencias = { ...preferencias, avisados: registrarAvisados(preferencias.avisados, enviados) };
    gravar();
  }

  async function ligar() {
    if ((await pedirPermissao()) !== 'granted') {
      aviso.mostrar('Sem permissão do navegador, os lembretes ficam desligados.');
      return;
    }
    preferencias = { ...preferencias, ligado: true };
    gravar();
    verificar();
  }

  tela.lembretesLigado.addEventListener('click', async () => {
    if (preferencias.ligado && permitido()) {
      preferencias = { ...preferencias, ligado: false };
      gravar();
    } else {
      await ligar();
    }
    desenhar();
  });
  tela.lembretesAntecedencia.innerHTML = ANTECEDENCIAS.map(
    (opcao) => `<option value="${opcao.minutos}">${opcao.nome}</option>`,
  ).join('');
  tela.lembretesAntecedencia.addEventListener('change', () => {
    preferencias = { ...preferencias, antecedencia: Number(tela.lembretesAntecedencia.value) };
    gravar();
    verificar();
  });

  setInterval(verificar, UM_MINUTO);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') verificar();
  });

  return { desenhar, verificar, obterAntecedencia: () => preferencias.antecedencia };
}
