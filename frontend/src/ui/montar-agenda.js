/**
 * Monta tudo da agenda de uma vez (dados no aparelho, aba e lembretes), para o main.js só ligar ao resto do app.
 */
import { dataDeHoje } from '../domain/agenda-datas.js';
import { proximaDataPorOrcamento } from '../domain/agenda.js';
import { criarDadosDaAgenda } from '../app/dados-da-agenda.js';
import { criarAbaAgenda } from './aba-agenda.js';
import { criarLembretes } from './lembretes.js';

/**
 * @typedef {import('../domain/agenda.js').Compromisso} Compromisso
 * @typedef {import('../domain/historico.js').RegistroDoHistorico} Registro
 * @param {import('./tela.js').Tela} tela
 * @param {{armazenamento: {ler: Function, gravar: Function},
 *   obterHistorico: () => Registro[], gravarHistorico: (historico: Registro[]) => void,
 *   aoMudar: (antes: Compromisso[], depois: Compromisso[]) => void,
 *   aoRedesenhar: () => void,
 *   aviso: {mostrar: (texto: string, opcoes?: {aoDesfazer?: () => void}) => void}}} dependencias
 */
export function montarAgenda(tela, { armazenamento, obterHistorico, gravarHistorico, aoMudar, aoRedesenhar, aviso }) {
  const dados = criarDadosDaAgenda({
    armazenamento,
    aoMudar,
    aoRedesenhar: () => {
      aba.desenhar();
      aoRedesenhar();
    },
  });
  const lembretes = criarLembretes(tela, { armazenamento, obterCompromissos: dados.obter, aviso });
  const aba = criarAbaAgenda(tela, {
    obterCompromissos: dados.obter,
    gravarCompromissos: dados.gravar,
    obterHistorico,
    gravarHistorico,
    obterAntecedencia: lembretes.obterAntecedencia,
    aviso,
  });

  return {
    obter: dados.obter,
    aplicar: dados.aplicar,
    /** Redesenha a aba e a parte da Conta que mostra o estado dos lembretes. */
    desenhar() {
      aba.desenhar();
      lembretes.desenhar();
      lembretes.verificar();
    },
    agendarOrcamento: aba.agendarOrcamento,
    /** Para a aba Salvos mostrar "Agendado para dd/mm": {orcamentoId: "AAAA-MM-DD"}. */
    datasPorOrcamento: () => proximaDataPorOrcamento(dados.obter(), dataDeHoje()),
  };
}
