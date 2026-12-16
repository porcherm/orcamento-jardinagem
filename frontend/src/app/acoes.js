/**
 * Ações do usuário: salvar, copiar, novo orçamento, abrir/apagar do histórico.
 * Separado do main.js para manter o arquivo dentro do limite de linhas.
 */
import { salvarNoHistorico, criarRegistro, atualizarNoHistorico, apagarOrcamento } from '../domain/historico.js';
import { marcarComoEnviado } from '../domain/status.js';
import * as Pedido from '../app/pedido.js';
import { ULTIMO_PASSO } from '../app/navegacao.js';
import { CHAVES } from '../infra/armazenamento.js';
import { copiarTexto } from '../ui/area-de-transferencia.js';

/**
 * @typedef {Object} AcoesDeps
 * @property {import('../app/pedido.js').PedidoNaTela} pedido
 * @property {import('../domain/orcamento.js').ResultadoDoOrcamento} resultado
 * @property {import('../ui/tela.js').ElementosDaTela} tela
 * @property {(novoPedido: import('../app/pedido.js').PedidoNaTela) => void} substituirPedido
 * @property {(novoPedido: import('../app/pedido.js').PedidoNaTela) => void} alterarPedido
 * @property {(passo: number) => void} navegacaoIrParaPasso
 * @property {import('../ui/aviso.js').Aviso} aviso
 * @property {import('../infra/armazenamento.js').Armazenamento} armazenamento
 * @property {(novoHistorico: import('../domain/historico.js').HistoricoNormalizado) => void} gravarHistorico
 */

function salvar(deps, historico, resultado, enviado = false) {
  const { pedido, armazenamento } = deps;
  const salvo = salvarNoHistorico(historico, criarRegistro({ ...pedido, id: pedido.id }, resultado));
  deps.gravarHistorico(
    enviado ? atualizarNoHistorico(salvo, pedido.id, (registro) => marcarComoEnviado(registro)) : salvo,
  );
  armazenamento.gravar(CHAVES.RASCUNHO, pedido);
}

function apagar(deps, historico, id) {
  const { pedido, gravarHistorico, alterarPedido, aviso } = deps;
  const apagado = apagarOrcamento(historico, pedido, id);
  if (!apagado) return;
  gravarHistorico(apagado.historico);
  alterarPedido(apagado.pedido);
  aviso.mostrar('Orçamento apagado.', {
    aoDesfazer: () => {
      const restaurado = apagarOrcamento(apagado.historico, apagado.pedido, id);
      if (restaurado) {
        gravarHistorico(restaurado.historico);
        alterarPedido(restaurado.pedido);
      }
    },
  });
}

/**
 * @param {AcoesDeps} deps
 * @param {import('../domain/historico.js'].HistoricoNormalizado} historico
 */
export function criarAcoes(deps, historico) {
  const { pedido, resultado, tela, substituirPedido, navegacaoIrParaPasso, aviso } = deps;

  return {
    salvarOrcamento: ({ silencioso = false, enviado = false } = {}) => {
      if (!resultado.total) {
        if (!silencioso) aviso.mostrar('Preencha medidas e serviço antes de salvar.');
        return;
      }
      salvar(deps, historico, resultado, enviado);
      if (!silencioso) aviso.mostrar('Orçamento salvo ✓');
    },
    copiarOrcamento: async () => {
      if (!resultado.total) return;
      salvar(deps, historico, resultado, true);
      if (await copiarTexto(tela.mensagem.value)) {
        aviso.mostrar('Orçamento copiado! É só colar no WhatsApp.');
      } else {
        tela.detalhesMensagem.open = true;
        tela.mensagem.select();
        aviso.mostrar('Selecionei o texto: copie com Ctrl+C ou segurando o dedo.');
      }
    },
    comecarNovoOrcamento: () => {
      const anterior = pedido;
      substituirPedido(Pedido.criarPedidoVazio());
      navegacaoIrParaPasso(0);
      document.getElementById('medida-0-0')?.focus({ preventScroll: true });
      aviso.mostrar('Começando um orçamento novo.', { aoDesfazer: () => substituirPedido(anterior) });
    },
    abrirDoHistorico: (id) => {
      const registro = historico.find((item) => item.id === id);
      if (registro) {
        substituirPedido({ ...registro.pedido, id: registro.id });
        navegacaoIrParaPasso(ULTIMO_PASSO);
        aviso.mostrar('Orçamento aberto. Salvar atualiza o mesmo orçamento.');
      }
    },
    apagarDoHistorico: (id) => apagar(deps, historico, id),
  };
}
