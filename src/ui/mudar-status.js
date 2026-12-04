/**
 * Mudar a situação de um orçamento (usado nas abas Salvos e Rendimentos), sempre com "Desfazer".
 */
import { alterarStatusNoHistorico } from '../domain/historico.js';
import { NOMES_DOS_STATUS } from '../domain/status.js';

/**
 * @param {{obterHistorico: () => import('../domain/historico.js').RegistroDoHistorico[],
 *   gravarHistorico: (historico: import('../domain/historico.js').RegistroDoHistorico[]) => void,
 *   aviso: {mostrar: (texto: string, opcoes?: {aoDesfazer?: () => void}) => void}}} dependencias
 * @returns {(id: string, status: string) => void}
 */
export function criarMudancaDeStatus({ obterHistorico, gravarHistorico, aviso }) {
  return (id, status) => {
    const anterior = obterHistorico();
    gravarHistorico(alterarStatusNoHistorico(anterior, id, status));
    aviso.mostrar(`Marcado como "${NOMES_DOS_STATUS[status]}".`, { aoDesfazer: () => gravarHistorico(anterior) });
  };
}
