/**
 * Guarda dados no aparelho (localStorage) sem deixar erros vazarem para a tela.
 * Navegadores em modo privado, cota cheia ou JSON corrompido simplesmente
 * fazem a leitura devolver o valor padrão.
 */

export const CHAVES = Object.freeze({
  CONFIGURACAO: 'configuracao',
  HISTORICO: 'historico',
  RASCUNHO: 'rascunho',
  NAVEGACAO: 'navegacao',
  PENDENTES: 'pendentes',
  COMPROMISSOS: 'compromissos',
  LEMBRETES: 'lembretes',
});

const PREFIXO = 'orcamento-jardinagem:';

/**
 * @param {Pick<Storage, 'getItem'|'setItem'>|undefined} [storage]  Injetável para testes.
 * @param {string} [conta]  separa os dados de cada conta (ver infra/conta.js)
 */
export function criarArmazenamento(storage = obterLocalStorage(), conta = '') {
  const prefixo = PREFIXO + conta;
  return {
    /**
     * @template T
     * @param {string} chave
     * @param {T} padrao
     * @returns {T|unknown}
     */
    ler(chave, padrao) {
      try {
        const bruto = storage?.getItem(prefixo + chave);
        return bruto == null ? padrao : JSON.parse(bruto);
      } catch {
        return padrao;
      }
    },

    /**
     * @param {string} chave
     * @param {unknown} valor
     * @returns {boolean} se conseguiu gravar
     */
    gravar(chave, valor) {
      try {
        if (!storage) return false;
        storage.setItem(prefixo + chave, JSON.stringify(valor));
        return true;
      } catch {
        return false;
      }
    },
  };
}

function obterLocalStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}
