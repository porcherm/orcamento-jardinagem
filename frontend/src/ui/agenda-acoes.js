/**
 * O que cada botão de um compromisso faz (concluir, remarcar, apagar, rota, WhatsApp, Google Agenda)
 * e a exportação para o calendário. Tudo com "Desfazer" quando muda dados.
 */
import { apagarCompromisso, emAbertoDoOrcamento, marcarFeito, proximos } from '../domain/agenda.js';
import { dataDeHoje } from '../domain/agenda-datas.js';
import { gerarIcs, linkDaRota, linkDeConfirmacaoNoWhatsApp, linkDoGoogleAgenda } from '../domain/agenda-exportar.js';
import { alterarStatusNoHistorico } from '../domain/historico.js';
import { STATUS } from '../domain/status.js';
import { entregar } from './entregar-arquivo.js';

/**
 * @typedef {import('../domain/agenda.js').Compromisso} Compromisso
 * @typedef {Object} DependenciasDasAcoes
 * @property {() => Compromisso[]} obterCompromissos
 * @property {(lista: Compromisso[]) => void} gravarCompromissos  grava, sincroniza e redesenha
 * @property {() => import('../domain/historico.js').RegistroDoHistorico[]} obterHistorico
 * @property {(historico: import('../domain/historico.js').RegistroDoHistorico[]) => void} gravarHistorico
 * @property {() => number} obterAntecedencia  minutos, para o alarme do arquivo de calendário
 * @property {(compromisso: Compromisso) => void} remarcar  abre o formulário com o compromisso
 * @property {{mostrar: (texto: string, opcoes?: {aoDesfazer?: () => void}) => void}} aviso
 */

/** @param {DependenciasDasAcoes} dependencias */
export function criarAcoesDaAgenda(dependencias) {
  const { obterCompromissos, gravarCompromissos, obterHistorico, gravarHistorico, aviso } = dependencias;

  /**
   * Concluir o último compromisso de um orçamento aprovado marca o orçamento como Feito;
   * "Desfazer" volta os dois.
   * @param {Compromisso} compromisso
   */
  function concluir(compromisso) {
    const antes = obterCompromissos();
    const historicoAntes = obterHistorico();
    const depois = marcarFeito(antes, compromisso.id, true);
    gravarCompromissos(depois);
    const registro = historicoAntes.find((item) => item.id === compromisso.orcamentoId);
    const avancar = registro?.status === STATUS.APROVADO && emAbertoDoOrcamento(depois, registro.id).length === 0;
    if (avancar && registro) gravarHistorico(alterarStatusNoHistorico(historicoAntes, registro.id, STATUS.FEITO));
    const texto = avancar ? 'Concluído. O orçamento foi marcado como "Feito".' : 'Compromisso concluído ✓';
    aviso.mostrar(texto, {
      aoDesfazer: () => {
        gravarCompromissos(antes);
        if (avancar) gravarHistorico(historicoAntes);
      },
    });
  }

  /** @param {Compromisso} compromisso */
  function apagar(compromisso) {
    const antes = obterCompromissos();
    gravarCompromissos(apagarCompromisso(antes, compromisso.id));
    aviso.mostrar('Compromisso apagado.', { aoDesfazer: () => gravarCompromissos(antes) });
  }

  /** @param {string} url */
  function abrirLink(url) {
    window.open(url, '_blank', 'noopener');
  }

  /** @param {Compromisso} compromisso */
  function irParaARota(compromisso) {
    const link = linkDaRota(compromisso);
    if (link) abrirLink(link);
    else aviso.mostrar('Sem endereço neste compromisso. Toque em Remarcar para preencher.');
  }

  /** Leva os compromissos em aberto para o calendário do celular ou o Google Agenda (arquivo .ics com alarme). */
  async function exportar() {
    const abertos = proximos(obterCompromissos(), dataDeHoje());
    if (!abertos.length) return aviso.mostrar('Nenhum compromisso para levar ao calendário.');
    const texto = gerarIcs(abertos, { antecedencia: dependencias.obterAntecedencia() });
    const arquivo = new File([texto], 'agenda-jardinagem.ics', { type: 'text/calendar' });
    if ((await entregar(arquivo)) === 'baixado') {
      aviso.mostrar('Arquivo baixado. Abra-o para adicionar ao Google Agenda ou ao calendário do celular.');
    }
  }

  /** @type {Record<string, (compromisso: Compromisso) => void>} */
  const porAcao = {
    feito: concluir,
    reabrir: (compromisso) => gravarCompromissos(marcarFeito(obterCompromissos(), compromisso.id, false)),
    remarcar: dependencias.remarcar,
    apagar,
    rota: irParaARota,
    confirmar: (compromisso) => abrirLink(linkDeConfirmacaoNoWhatsApp(compromisso)),
    google: (compromisso) => abrirLink(linkDoGoogleAgenda(compromisso)),
  };

  return { porAcao, exportar };
}
