import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as Sincronia from '../src/domain/sincronia.js';
import { criarSincronizador } from '../src/app/sincronizador.js';
import { criarArmazenamento } from '../src/infra/armazenamento.js';
import { escolherConta, prefixoDaConta } from '../src/infra/conta.js';
import { criarConfigPadrao } from '../src/domain/precos.js';

const registro = (id, salvoEm = 1, total = 100) => ({ id, salvoEm, total, pedido: {} });
const nenhumPendente = () => Sincronia.normalizarPendentes(null);
const ids = (lista) => lista.map((item) => item.id);

function memoria() {
  const dados = new Map();
  return { getItem: (chave) => dados.get(chave) ?? null, setItem: (chave, valor) => dados.set(chave, valor) };
}

function criarCenario(inicial = []) {
  const estado = { historico: inicial, config: criarConfigPadrao(), enviados: [], apagados: [], falhas: 0 };
  const receber = {};
  const nuvem = {
    escutarOrcamentos: (aoReceber) => ((receber.orcamentos = aoReceber), () => {}),
    escutarCompromissos: () => () => {},
    salvarCompromisso: async () => {},
    apagarCompromisso: async () => {},
    escutarConfig: (aoReceber) => ((receber.config = aoReceber), () => {}),
    salvarOrcamento: async (item) => estado.enviados.push(item.id),
    apagarOrcamento: async (id) => estado.apagados.push(id),
    salvarConfig: async () => {},
  };
  const sincronizador = criarSincronizador({
    armazenamento: criarArmazenamento(memoria()),
    obterHistorico: () => estado.historico,
    aplicarHistorico: (lista) => (estado.historico = lista),
    obterConfig: () => estado.config,
    aplicarConfig: (config) => (estado.config = config),
    aoFalhar: () => (estado.falhas += 1),
    atraso: 0,
  });
  return { estado, receber, nuvem, sincronizador };
}

const esperarEnvios = () => new Promise((pronto) => setTimeout(pronto, 5));

describe('juntar aparelho e nuvem', () => {
  it('a nuvem manda no que não está pendente, e o pendente do aparelho prevalece', () => {
    const pendentes = Sincronia.marcarOrcamentos(nenhumPendente(), ['novo', 'apagado']);
    const junto = Sincronia.mesclarHistorico(
      [registro('novo', 3), registro('velho', 1)],
      [registro('apagado', 2), registro('de-outro-aparelho', 4)],
      pendentes,
    );
    assert.deepEqual(ids(junto), ['de-outro-aparelho', 'novo']);
  });

  it('percebe o que foi criado, alterado e apagado, sem ligar para a ordem das chaves', () => {
    const antes = [registro('a'), registro('b'), registro('c')];
    const depois = [{ pedido: {}, total: 100, salvoEm: 1, id: 'a' }, registro('b', 1, 200), registro('d')];
    assert.deepEqual(Sincronia.idsAlterados(antes, depois), ['b', 'd', 'c']);
  });

  it('confirmação antiga não tira da fila uma mudança mais nova', () => {
    const primeira = Sincronia.marcarOrcamentos(nenhumPendente(), ['a']);
    const segunda = Sincronia.marcarOrcamentos(primeira, ['a']);
    assert.ok('a' in Sincronia.confirmarOrcamento(segunda, 'a', primeira.orcamentos.a).orcamentos);
  });
});

describe('sincronizador', () => {
  it('na primeira vez envia o que já estava no aparelho', async () => {
    const { estado, nuvem, sincronizador } = criarCenario([registro('a')]);
    sincronizador.iniciar(nuvem);
    await esperarEnvios();
    assert.deepEqual(estado.enviados, ['a']);
  });

  it('depois de confirmado, o que sumiu da nuvem some do aparelho', async () => {
    const { estado, receber, nuvem, sincronizador } = criarCenario([registro('a')]);
    sincronizador.iniciar(nuvem);
    await esperarEnvios();
    receber.orcamentos([]);
    assert.deepEqual(estado.historico, []);
  });

  it('apagar no aparelho apaga na nuvem', async () => {
    const { estado, nuvem, sincronizador } = criarCenario([]);
    sincronizador.iniciar(nuvem);
    estado.historico = [];
    sincronizador.historicoMudou([registro('a')], []);
    await esperarEnvios();
    assert.deepEqual(estado.apagados, ['a']);
  });

  it('se a nuvem recusar, o orçamento continua no aparelho', async () => {
    const { estado, receber, nuvem, sincronizador } = criarCenario([registro('a')]);
    sincronizador.iniciar({ ...nuvem, salvarOrcamento: () => Promise.reject(new Error('recusado')) });
    await esperarEnvios();
    receber.orcamentos([]);
    assert.deepEqual(ids(estado.historico), ['a']);
    assert.equal(estado.falhas, 1);
  });

  it('preços da nuvem substituem os do aparelho', () => {
    const { estado, receber, nuvem, sincronizador } = criarCenario();
    sincronizador.iniciar(nuvem);
    receber.config({ ...criarConfigPadrao(), valorMinimo: 150 });
    assert.equal(estado.config.valorMinimo, 150);
  });
});

describe('dados por conta no aparelho', () => {
  it('a primeira conta herda o que já existia; a outra tem o próprio espaço', () => {
    const storage = memoria();
    assert.equal(escolherConta('ana', storage), false);
    assert.equal(prefixoDaConta(storage), '');
    assert.equal(escolherConta('bia', storage), true);
    assert.equal(prefixoDaConta(storage), 'bia:');
    assert.equal(escolherConta('ana', storage), true);
    assert.equal(prefixoDaConta(storage), '');
  });
});
