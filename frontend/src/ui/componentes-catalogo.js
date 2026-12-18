/**
 * HTML do catálogo de espécies e materiais: no passo Plantas (com contadores) e na aba Preços.
 * Funções puras; todo texto variável passa por escaparHtml.
 */
import { CATEGORIAS, aceitaDecimais, buscarNoCatalogo, lerQuantidade } from '../domain/catalogo.js';
import { formatarMoeda } from '../shared/formatacao.js';
import { numeroParaCampo } from '../shared/numeros.js';
import { escaparHtml } from './html.js';
import { caminhoDaFoto } from './fotos-do-catalogo.js';

/** @typedef {import('../domain/catalogo.js').ItemDoCatalogo} ItemDoCatalogo */

/** @param {ItemDoCatalogo} item */
const precoDoItem = (item) =>
  item.preco === null
    ? '<small class="sem-preco">sem preço · a combinar</small>'
    : `<small>${escaparHtml(formatarMoeda(item.preco))}/${escaparHtml(item.unidade)}</small>`;

/**
 * Resumo do que já foi escolhido, logo acima do catálogo.
 * @param {import('../domain/orcamento.js').ItemDoOrcamento[]} itens  do resultado do orçamento
 */
export function renderizarEscolhidos(itens) {
  const materiais = itens.filter((item) => item.tipo === 'material');
  if (!materiais.length) return '<p class="nota">Nada escolhido ainda</p>';
  const linhas = materiais
    .map(
      (item) =>
        `<li><span>${escaparHtml(item.descricao)}</span><span>${item.aCombinar ? 'a combinar' : escaparHtml(formatarMoeda(item.valor))}</span></li>`,
    )
    .join('');
  return `<strong>Escolhidos</strong><ul>${linhas}</ul>`;
}

/**
 * @param {ItemDoCatalogo} item
 * @param {string|number|undefined} digitado
 */
function renderizarItem(item, digitado) {
  const id = escaparHtml(item.id);
  const nome = escaparHtml(item.nome);
  const quantidade = lerQuantidade(item, digitado);
  const teclado = aceitaDecimais(item) ? 'decimal' : 'numeric';
  const valor = digitado === undefined || quantidade === 0 ? '' : escaparHtml(digitado);
  const caminho = caminhoDaFoto(item.id);
  // alt vazio: o nome já está escrito ao lado, o leitor de tela não precisa ouvir duas vezes.
  const foto = caminho
    ? `<img class="foto" src="${escaparHtml(caminho)}" alt="" width="96" height="96" loading="lazy" decoding="async">`
    : '';
  return `<div class="item-catalogo${quantidade > 0 ? ' on' : ''}" data-item="${id}">
      ${foto}<span class="nome">${nome} ${precoDoItem(item)}</span>
      <div class="contador">
        <button type="button" data-mudar-item="${id}" data-diferenca="-1" aria-label="Tirar 1 de ${nome}">−</button>
        <input type="text" inputmode="${teclado}" autocomplete="off" placeholder="0" data-quantidade-item="${id}"
          value="${valor}" aria-label="Quantidade de ${nome} (${escaparHtml(item.unidade)})">
        <button type="button" data-mudar-item="${id}" data-diferenca="1" aria-label="Pôr 1 de ${nome}">+</button>
      </div>
    </div>`;
}

/**
 * Catálogo agrupado por categoria. Abre a categoria que tem item escolhido, a que a pessoa abriu
 * e todas quando há busca.
 * @param {ItemDoCatalogo[]} catalogo
 * @param {Record<string, string|number>} materiais
 * @param {{busca: string, abertas: Set<string>}} opcoes
 */
export function renderizarCatalogoNoOrcamento(catalogo, materiais, { busca, abertas }) {
  const encontrados = buscarNoCatalogo(catalogo, busca);
  if (!encontrados.length) return '<p class="vazio">Nada encontrado com esse nome.</p>';
  return CATEGORIAS.map((categoria) => {
    const itens = encontrados.filter((item) => item.categoria === categoria.id);
    if (!itens.length) return '';
    const escolhidos = itens.filter((item) => lerQuantidade(item, materiais[item.id]) > 0).length;
    const aberta = Boolean(busca.trim()) || escolhidos > 0 || abertas.has(categoria.id);
    const contagem = escolhidos ? `<span>${escolhidos} escolhido${escolhidos === 1 ? '' : 's'}</span>` : '';
    return `<details class="categoria" data-categoria="${categoria.id}"${aberta ? ' open' : ''}>
      <summary>${escaparHtml(categoria.nome)} ${contagem}</summary>
      ${itens.map((item) => renderizarItem(item, materiais[item.id])).join('')}
    </details>`;
  }).join('');
}

/**
 * Preços do catálogo na aba Preços: campo vazio = sem preço ("a combinar").
 * Com `campo: 'custo'` mostra o preço de compra (só o Cristiano vê), com o mesmo desenho.
 * @param {ItemDoCatalogo[]} catalogo
 * @param {'preco'|'custo'} [campo]
 */
export function renderizarPrecosDoCatalogo(catalogo, campo = 'preco') {
  const atributo = campo === 'custo' ? 'data-custo-do-item' : 'data-preco-do-item';
  const rotulo = campo === 'custo' ? 'Preço de compra de' : 'Preço de';
  return CATEGORIAS.map((categoria) => {
    const itens = catalogo.filter((item) => item.categoria === categoria.id);
    const comPreco = itens.filter((item) => item[campo] !== null).length;
    const linhas = itens
      .map(
        (item) => `<tr>
          <td>${escaparHtml(item.nome)}</td>
          <td><input type="text" inputmode="decimal" autocomplete="off" placeholder="—"
            ${atributo}="${escaparHtml(item.id)}" value="${item[campo] === null ? '' : numeroParaCampo(item[campo])}"
            aria-label="${rotulo} ${escaparHtml(item.nome)} por ${escaparHtml(item.unidade)}"> <small>/${escaparHtml(item.unidade)}</small></td>
        </tr>`,
      )
      .join('');
    return `<details class="categoria">
      <summary>${escaparHtml(categoria.nome)} <span>${comPreco} de ${itens.length} com preço</span></summary>
      <table class="precos"><tbody>${linhas}</tbody></table>
    </details>`;
  }).join('');
}
