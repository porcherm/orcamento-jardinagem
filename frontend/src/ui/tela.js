/**
 * Elementos da tela usados pelo app, buscados uma vez só.
 * Se um id mudar no index.html e esquecerem de mudar aqui, o app avisa logo
 * no início, em vez de quebrar mais tarde num clique.
 */

/**
 * @template {HTMLElement} T
 * @param {string} id
 * @returns {T}
 */
export function buscarPorId(id) {
  const elemento = document.getElementById(id);
  if (!elemento) throw new Error(`Elemento #${id} não encontrado no index.html`);
  return /** @type {T} */ (elemento);
}

/**
 * Todos os elementos que batem com o seletor, já como lista de HTMLElement.
 * @param {ParentNode} raiz
 * @param {string} seletor
 * @returns {HTMLElement[]}
 */
export const elementosEm = (raiz, seletor) =>
  [...raiz.querySelectorAll(seletor)].map((e) => /** @type {HTMLElement} */ (e));

/** @typedef {ReturnType<typeof obterElementosDaTela>} Tela */

/** Peças das abas Rendimentos e Agenda, e dos lembretes (ficam na Conta). */
function obterElementosDasAbas() {
  /** @type {(id: string) => HTMLElement} */
  const elemento = buscarPorId;
  return {
    resumoMes: elemento('resumo-mes'),
    listaAReceber: elemento('lista-a-receber'),
    listaRecebidos: elemento('lista-recebidos'),
    contagemAReceber: elemento('contagem-a-receber'),
    contagemRecebidos: elemento('contagem-recebidos'),
    novoCompromisso: elemento('novo-compromisso'),
    exportarAgenda: elemento('exportar-agenda'),
    formAgenda: elemento('form-agenda'),
    visaoAgenda: elemento('visao-agenda'),
    mesAgenda: elemento('mes-agenda'),
    listaAgenda: elemento('lista-agenda'),
    contagemAgenda: elemento('contagem-agenda'),
    lembretesLigado: elemento('lembretes-ligado'),
    lembretesAntecedencia: /** @type {HTMLSelectElement} */ (buscarPorId('lembretes-antecedencia')),
    lembretesTexto: elemento('lembretes-texto'),
  };
}

export function obterElementosDaTela() {
  /** @type {(id: string) => HTMLInputElement} */
  const campo = buscarPorId;
  /** @type {(id: string) => HTMLElement} */
  const elemento = buscarPorId;

  return {
    cliente: campo('cliente'),
    endereco: campo('endereco'),
    partes: elemento('partes'),
    adicionarParte: elemento('adicionar-parte'),
    servicos: elemento('servicos'),
    dificuldades: elemento('dificuldades'),
    deslocamento: campo('deslocamento'),
    descarte: campo('descarte'),
    frete: campo('frete'),
    desenho: elemento('desenho'),
    areaTotal: elemento('area-total'),
    total: elemento('total'),
    avisoMinimo: elemento('aviso-minimo'),
    avisoPrecos: elemento('aviso-precos'),
    usarPrecosDeHoje: elemento('usar-precos-de-hoje'),
    avisoLimite: elemento('aviso-limite'),
    detalhamento: elemento('detalhamento'),
    copiar: elemento('copiar'),
    enviarPdf: elemento('enviar-pdf'),
    salvar: elemento('salvar'),
    novo: elemento('novo'),
    aviso: elemento('aviso'),
    mensagem: /** @type {HTMLTextAreaElement} */ (buscarPorId('mensagem')),
    busca: campo('busca'),
    contagemHistorico: elemento('contagem-historico'),
    listaHistorico: elemento('lista-historico'),
    telefone: campo('telefone'),
    pix: campo('pix'),
    tabelaPrecos: elemento('tabela-precos'),
    valorMinimo: campo('valor-minimo'),
    fatores: /** @type {NodeListOf<HTMLInputElement>} */ (document.querySelectorAll('[data-fator]')),
    sair: elemento('sair'),
    desconectar: elemento('desconectar'),
    catalogoOrcamento: elemento('catalogo-orcamento'),
    buscaCatalogo: campo('busca-catalogo'),
    escolhidos: elemento('escolhidos'),
    precosCatalogo: elemento('precos-catalogo'),
    blocoDeCompra: elemento('bloco-compra'),
    precosDeCompra: elemento('precos-compra'),
    detalhesMensagem: /** @type {HTMLDetailsElement} */ (buscarPorId('detalhes-mensagem')),
    tituloTela: elemento('titulo-tela'),
    contagemPasso: elemento('contagem-passo'),
    passos: elemento('passos'),
    abas: elemento('menu-abas'),
    abrirMenu: elemento('abrir-menu'),
    voltarPasso: elemento('voltar-passo'),
    proximoPasso: elemento('proximo-passo'),
    barraTotal: elemento('barra-total'),
    barraArea: elemento('barra-area'),
    barraValor: elemento('barra-valor'),
    copiarPix: elemento('copiar-pix'),
    filtrosStatus: elemento('filtros-status'),
    ...obterElementosDasAbas(),
  };
}
