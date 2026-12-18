/**
 * Formulário de compromisso da aba Agenda: abre, avisa de conflito de horário enquanto se digita,
 * confere e entrega o compromisso pronto. Não grava nada: quem grava é a aba.
 */
import {
  DURACAO_PADRAO,
  PERIODOS,
  descreverHorario,
  encontrarConflitos,
  gerarIdDeCompromisso,
  normalizarCompromisso,
  validarCompromisso,
} from '../domain/agenda.js';
import { paraInteiroNaoNegativo } from '../shared/numeros.js';
import { renderizarFormulario } from './componentes-agenda-formulario.js';

/** @typedef {import('./componentes-agenda-formulario.js').ValoresDoFormulario} Valores */

/** @param {HTMLElement} formulario @returns {Record<string, string>} */
function lerCampos(formulario) {
  /** @type {Record<string, string>} */
  const campos = {};
  formulario.querySelectorAll('[data-campo]').forEach((elemento) => {
    const campo = /** @type {HTMLInputElement} */ (elemento);
    campos[campo.dataset.campo ?? ''] = campo.value;
  });
  return campos;
}

/** @param {HTMLElement} formulario @param {string} campo @param {string} valor */
function preencher(formulario, campo, valor) {
  const elemento = /** @type {HTMLInputElement|null} */ (formulario.querySelector(`[data-campo="${campo}"]`));
  if (elemento) elemento.value = valor;
}

/** @param {HTMLElement} formulario @param {Record<string, () => void>} acoes */
function ligarEventos(formulario, { aoEscolherOrcamento, mostrarConflitos, salvar, fechar }) {
  formulario.addEventListener('change', (evento) => {
    const campo = /** @type {HTMLElement} */ (evento.target).dataset.campo;
    if (campo === 'orcamentoId') aoEscolherOrcamento();
    if (campo === 'periodo') {
      const comHora = lerCampos(formulario).periodo === PERIODOS.HORA;
      formulario
        .querySelectorAll('[data-so-com-hora]')
        .forEach((parte) => /** @type {HTMLElement} */ (parte).toggleAttribute('hidden', !comHora));
    }
    mostrarConflitos();
  });
  formulario.addEventListener('input', mostrarConflitos);
  formulario.addEventListener('click', (evento) => {
    const acao = /** @type {HTMLElement} */ (evento.target)
      .closest('[data-agenda-form]')
      ?.getAttribute('data-agenda-form');
    if (acao === 'salvar') salvar();
    if (acao === 'cancelar') fechar();
  });
}

/**
 * @param {HTMLElement} formulario
 * @param {{obterOrcamentos: () => import('../domain/historico.js').RegistroDoHistorico[],
 *   obterCompromissos: () => import('../domain/agenda.js').Compromisso[],
 *   aoSalvar: (compromisso: import('../domain/agenda.js').Compromisso) => void}} dependencias
 */
export function criarFormularioDaAgenda(formulario, { obterOrcamentos, obterCompromissos, aoSalvar }) {
  /** @type {Valores|null} */
  let aberto = null;

  const aviso = () => /** @type {HTMLElement} */ (formulario.querySelector('#ag-aviso'));

  /** O compromisso como está no formulário agora (id novo ou o de quem está sendo remarcado). */
  function montarCompromisso() {
    const campos = lerCampos(formulario);
    const agora = Date.now();
    return normalizarCompromisso({
      ...campos,
      id: aberto?.id ?? gerarIdDeCompromisso(agora),
      orcamentoId: campos.orcamentoId || null,
      dias: paraInteiroNaoNegativo(campos.dias) || 1,
      duracao: paraInteiroNaoNegativo(campos.duracao) || DURACAO_PADRAO,
      criadoEm: agora,
      salvoEm: agora,
      feito: false,
    });
  }

  /** Avisa, sem impedir, quando já tem algo no mesmo horário. */
  function mostrarConflitos() {
    const candidato = montarCompromisso();
    const conflitos = candidato ? encontrarConflitos(obterCompromissos(), candidato) : [];
    aviso().textContent = conflitos.length
      ? `Atenção: no mesmo horário já tem ${conflitos.map((item) => `${item.titulo} (${descreverHorario(item)})`).join(', ')}.`
      : '';
  }

  /** Escolheu um orçamento: traz cliente, bairro e serviço dele. */
  function aoEscolherOrcamento() {
    const registro = obterOrcamentos().find((item) => item.id === lerCampos(formulario).orcamentoId);
    if (!registro) return;
    preencher(formulario, 'cliente', registro.cliente);
    preencher(formulario, 'endereco', registro.endereco);
    if (!lerCampos(formulario).titulo) preencher(formulario, 'titulo', registro.resumoDosServicos);
  }

  function salvar() {
    const campos = lerCampos(formulario);
    const erro = validarCompromisso({ ...campos, orcamentoId: campos.orcamentoId || null });
    const compromisso = erro ? null : montarCompromisso();
    if (!compromisso) {
      aviso().textContent = erro || 'Confira os dados.';
      return;
    }
    const anterior = obterCompromissos().find((item) => item.id === compromisso.id);
    aoSalvar({ ...compromisso, criadoEm: anterior?.criadoEm ?? compromisso.criadoEm });
  }

  ligarEventos(formulario, { aoEscolherOrcamento, mostrarConflitos, salvar, fechar: () => fechar() });

  /** @param {Valores} valores */
  function abrir(valores) {
    aberto = valores;
    formulario.innerHTML = renderizarFormulario(valores, obterOrcamentos());
    formulario.hidden = false;
    mostrarConflitos();
    formulario.querySelector('#ag-titulo')?.scrollIntoView?.({ block: 'nearest' });
    /** @type {HTMLElement|null} */ (formulario.querySelector('#ag-titulo'))?.focus({ preventScroll: true });
  }

  function fechar() {
    aberto = null;
    formulario.hidden = true;
    formulario.innerHTML = '';
  }

  return { abrir, fechar };
}
