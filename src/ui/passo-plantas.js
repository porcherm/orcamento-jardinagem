/**
 * Passo "Plantas" do orçamento: busca no catálogo e contadores de cada espécie ou material.
 */
import { lerQuantidade, proximaQuantidade } from '../domain/catalogo.js';
import * as Pedido from '../app/pedido.js';
import {
  renderizarCatalogoNoOrcamento,
  renderizarCreditosDasFotos,
  renderizarEscolhidos,
} from './componentes-catalogo.js';

/**
 * @param {import('./tela.js').Tela} tela
 * @param {{obterCatalogo: () => import('../domain/catalogo.js').ItemDoCatalogo[],
 *   obterPedido: () => import('../app/pedido.js').PedidoNaTela,
 *   obterAreaTotal: () => number,
 *   aoMudarPedido: (pedido: import('../app/pedido.js').PedidoNaTela) => void}} dependencias
 */
export function criarPassoPlantas(tela, { obterCatalogo, obterPedido, obterAreaTotal, aoMudarPedido }) {
  /** Categorias que a pessoa abriu (para não fecharem sozinhas ao redesenhar). */
  const abertas = new Set(['gramas']); // a mais usada já começa aberta

  function desenhar() {
    tela.catalogoOrcamento.innerHTML = renderizarCatalogoNoOrcamento(obterCatalogo(), obterPedido().materiais ?? {}, {
      busca: tela.buscaCatalogo.value,
      abertas,
    });
  }

  /** @param {import('../domain/orcamento.js').ResultadoDoOrcamento} resultado */
  function desenharEscolhidos(resultado) {
    tela.escolhidos.innerHTML = renderizarEscolhidos(resultado.itens);
  }

  const itemPorId = (id) => obterCatalogo().find((item) => item.id === id);

  tela.catalogoOrcamento.addEventListener('click', (evento) => {
    const botao = /** @type {HTMLElement} */ (evento.target).closest('[data-mudar-item]');
    if (!(botao instanceof HTMLElement)) return;
    const item = itemPorId(botao.dataset.mudarItem);
    if (!item) return;
    const pedido = obterPedido();
    const atual = lerQuantidade(item, pedido.materiais?.[item.id]);
    const nova = proximaQuantidade(item, atual, Number(botao.dataset.diferenca), obterAreaTotal());
    aoMudarPedido(Pedido.alterarMaterial(pedido, item.id, nova));
    desenhar();
  });
  // Digitando a quantidade: recalcula sem redesenhar (o cursor não pula), só marca a linha.
  tela.catalogoOrcamento.addEventListener('input', (evento) => {
    const campo = /** @type {HTMLInputElement} */ (evento.target);
    const item = itemPorId(campo.dataset.quantidadeItem);
    if (!item) return;
    aoMudarPedido(Pedido.alterarMaterial(obterPedido(), item.id, campo.value));
    campo.closest('.item-catalogo')?.classList.toggle('on', lerQuantidade(item, campo.value) > 0);
  });
  tela.catalogoOrcamento.addEventListener(
    'toggle',
    (evento) => {
      const categoria = /** @type {HTMLDetailsElement} */ (evento.target);
      const id = categoria.dataset.categoria;
      if (!id) return;
      if (categoria.open) abertas.add(id);
      else abertas.delete(id);
    },
    true,
  );
  tela.buscaCatalogo.addEventListener('input', desenhar);
  // Os créditos não mudam com o pedido: desenha uma vez só.
  tela.creditosFotos.innerHTML = renderizarCreditosDasFotos(obterCatalogo());

  return { desenhar, desenharEscolhidos };
}
