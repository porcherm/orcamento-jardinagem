/**
 * Mantém o aparelho e a nuvem iguais. Não conhece a Firebase nem a tela:
 * recebe uma "nuvem" (infra/nuvem.js) e funções para ler e trocar os dados.
 */
import { normalizarHistorico } from '../domain/historico.js';
import { mesclarComPadrao } from '../domain/precos.js';
import * as Sincronia from '../domain/sincronia.js';
import { CHAVES } from '../infra/armazenamento.js';

/** O que falta a nuvem confirmar, gravado no aparelho para sobreviver a fechar o app. */
function criarFila(armazenamento, aoFalhar) {
  let pendentes = Sincronia.normalizarPendentes(armazenamento.ler(CHAVES.PENDENTES, null));
  /** Versões já enviadas e ainda sem resposta, para não enviar duas vezes. */
  const emEnvio = new Set();

  /** @param {Sincronia.Pendentes} novos */
  function trocar(novos) {
    pendentes = novos;
    armazenamento.gravar(CHAVES.PENDENTES, pendentes);
  }

  /**
   * @param {number} versao
   * @param {() => Promise<unknown>} operacao
   * @param {(atuais: Sincronia.Pendentes) => Sincronia.Pendentes} confirmar
   */
  function enviar(versao, operacao, confirmar) {
    if (emEnvio.has(versao)) return;
    emEnvio.add(versao);
    operacao()
      .then(() => trocar(confirmar(pendentes)))
      .catch(aoFalhar)
      .finally(() => emEnvio.delete(versao));
  }

  return { pendentes: () => pendentes, trocar, enviar };
}

/** Manda os orçamentos pendentes: o que não existe mais no aparelho é apagado na nuvem. */
function enviarOrcamentos(nuvem, fila, historico) {
  if (!nuvem) return;
  const porId = new Map(historico.map((item) => [item.id, item]));
  for (const [id, versao] of Object.entries(fila.pendentes().orcamentos)) {
    const registro = porId.get(id);
    fila.enviar(
      versao,
      () => (registro ? nuvem.salvarOrcamento(registro) : nuvem.apagarOrcamento(id)),
      (atuais) => Sincronia.confirmarOrcamento(atuais, id, versao),
    );
  }
}

function enviarConfig(nuvem, fila, config) {
  const versao = fila.pendentes().config;
  if (!nuvem || !versao) return;
  fila.enviar(
    versao,
    () => nuvem.salvarConfig(config),
    (atuais) => Sincronia.confirmarConfig(atuais, versao),
  );
}

/**
 * @typedef {import('../domain/historico.js').RegistroDoHistorico} Registro
 * @typedef {import('../domain/precos.js').Configuracao} Configuracao
 * @typedef {Object} Nuvem
 * @property {(aoReceber: (lista: unknown[]) => void, aoFalhar: () => void) => () => void} escutarOrcamentos
 * @property {(aoReceber: (config: unknown) => void, aoFalhar: () => void) => () => void} escutarConfig
 * @property {(registro: Registro) => Promise<unknown>} salvarOrcamento
 * @property {(id: string) => Promise<unknown>} apagarOrcamento
 * @property {(config: Configuracao) => Promise<unknown>} salvarConfig
 *
 * @param {{armazenamento: {ler: Function, gravar: Function},
 *   obterHistorico: () => Registro[], aplicarHistorico: (historico: Registro[]) => void,
 *   obterConfig: () => Configuracao, aplicarConfig: (config: Configuracao) => void,
 *   aoFalhar: () => void, atraso?: number}} dependencias
 */
export function criarSincronizador(dependencias) {
  const { obterHistorico, obterConfig, aoFalhar, atraso = 1500 } = dependencias;
  const fila = criarFila(dependencias.armazenamento, aoFalhar);
  /** @type {Nuvem|null} */
  let nuvem = null;
  /** @type {(() => void)[]} */
  let escutas = [];
  /** @type {ReturnType<typeof setTimeout>|undefined} */
  let espera;

  /** Espera a pessoa parar de digitar antes de mandar os preços. */
  function agendarConfig() {
    clearTimeout(espera);
    espera = setTimeout(() => enviarConfig(nuvem, fila, obterConfig()), atraso);
  }

  function receberOrcamentos(lista) {
    const junto = Sincronia.mesclarHistorico(obterHistorico(), normalizarHistorico(lista), fila.pendentes());
    if (!Sincronia.saoIguais(junto, obterHistorico())) dependencias.aplicarHistorico(junto);
  }

  function receberConfig(remota) {
    if (fila.pendentes().config) return;
    // Conta nova na nuvem: sobe os preços que já estão no aparelho.
    if (!remota) {
      fila.trocar(Sincronia.marcarConfig(fila.pendentes()));
      enviarConfig(nuvem, fila, obterConfig());
      return;
    }
    const config = mesclarComPadrao(remota);
    if (!Sincronia.saoIguais(config, obterConfig())) dependencias.aplicarConfig(config);
  }

  function parar() {
    escutas.forEach((cancelar) => cancelar());
    escutas = [];
    clearTimeout(espera);
    nuvem = null;
  }

  return {
    /** @param {Nuvem} novaNuvem */
    iniciar(novaNuvem) {
      parar();
      nuvem = novaNuvem;
      // Primeira vez deste aparelho: o que já estava salvo nele vai para a conta.
      if (!fila.pendentes().iniciado) {
        const ids = obterHistorico().map((item) => item.id);
        fila.trocar({ ...Sincronia.marcarOrcamentos(fila.pendentes(), ids), iniciado: true });
      }
      enviarOrcamentos(nuvem, fila, obterHistorico());
      enviarConfig(nuvem, fila, obterConfig());
      escutas = [nuvem.escutarOrcamentos(receberOrcamentos, aoFalhar), nuvem.escutarConfig(receberConfig, aoFalhar)];
    },
    parar,
    /** @param {Registro[]} antes @param {Registro[]} depois já deve ser o que obterHistorico devolve */
    historicoMudou(antes, depois) {
      fila.trocar(Sincronia.marcarOrcamentos(fila.pendentes(), Sincronia.idsAlterados(antes, depois)));
      enviarOrcamentos(nuvem, fila, obterHistorico());
    },
    configMudou() {
      fila.trocar(Sincronia.marcarConfig(fila.pendentes()));
      agendarConfig();
    },
  };
}
