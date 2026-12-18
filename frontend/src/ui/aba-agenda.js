/**
 * Aba Agenda: formulário de novo compromisso e os botões de cada um. As formas de ver (próximos e mês) ficam em
 * visoes-da-agenda.js, o que cada botão faz em agenda-acoes.js e as regras em domain/.
 */
import { encontrarConflitos, salvarCompromisso } from '../domain/agenda.js';
import { dataDeHoje, formatarDiaEMes } from '../domain/agenda-datas.js';
import { STATUS } from '../domain/status.js';
import { criarAcoesDaAgenda } from './agenda-acoes.js';
import { criarFormularioDaAgenda } from './agenda-formulario.js';
import { criarValoresVazios } from './componentes-agenda-formulario.js';
import { criarVisoesDaAgenda } from './visoes-da-agenda.js';

/**
 * @param {import('./tela.js').Tela} tela
 * @param {Omit<import('./agenda-acoes.js').DependenciasDasAcoes, 'remarcar'>} dependencias
 */
export function criarAbaAgenda(tela, dependencias) {
  const { obterCompromissos, gravarCompromissos, obterHistorico, aviso } = dependencias;

  /** Títulos dos outros compromissos que batem com o horário deste. */
  const conflitosDe = (compromisso) => encontrarConflitos(obterCompromissos(), compromisso).map((item) => item.titulo);
  const visoes = criarVisoesDaAgenda(tela, { obterCompromissos, conflitosDe });

  const formulario = criarFormularioDaAgenda(tela.formAgenda, {
    obterOrcamentos: () => obterHistorico().filter((registro) => registro.status !== STATUS.PAGO),
    obterCompromissos,
    aoSalvar: (compromisso) => {
      const remarcou = obterCompromissos().some((item) => item.id === compromisso.id);
      gravarCompromissos(salvarCompromisso(obterCompromissos(), compromisso));
      formulario.fechar();
      aviso.mostrar(remarcou ? 'Compromisso remarcado ✓' : `Agendado para ${formatarDiaEMes(compromisso.data)} ✓`);
    },
  });
  const acoes = criarAcoesDaAgenda({
    ...dependencias,
    remarcar: (compromisso) => formulario.abrir({ ...compromisso, orcamentoId: compromisso.orcamentoId ?? '' }),
  });

  tela.listaAgenda.addEventListener('click', (evento) => {
    const botao = /** @type {HTMLElement} */ (evento.target).closest('[data-agenda-acao]');
    const compromisso = obterCompromissos().find((item) => item.id === botao?.getAttribute('data-id'));
    if (botao && compromisso) acoes.porAcao[botao.getAttribute('data-agenda-acao') ?? '']?.(compromisso);
  });
  tela.novoCompromisso.addEventListener('click', () =>
    formulario.abrir({ ...criarValoresVazios(), data: dataDeHoje() }),
  );
  tela.exportarAgenda.addEventListener('click', acoes.exportar);

  return {
    desenhar: visoes.desenhar,
    /**
     * Vem do botão "Agendar" de um orçamento salvo: abre o formulário já ligado a ele.
     * @param {string} id
     */
    agendarOrcamento(id) {
      const registro = obterHistorico().find((item) => item.id === id);
      if (!registro) return;
      visoes.mostrarProximos();
      formulario.abrir({
        ...criarValoresVazios(),
        orcamentoId: registro.id,
        titulo: registro.resumoDosServicos,
        cliente: registro.cliente,
        endereco: registro.endereco,
        data: dataDeHoje(),
      });
    },
  };
}
