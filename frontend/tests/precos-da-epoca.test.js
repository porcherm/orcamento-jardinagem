/**
 * Orçamento enviado reabre com os preços da época; o histórico avisa antes de apagar os mais antigos.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calcularOrcamento, configParaOPedido } from '../src/domain/orcamento.js';
import { criarConfigPadrao, mesclarComPadrao, resumirPrecos } from '../src/domain/precos.js';
import { LIMITE_DO_HISTORICO, avisoDeLimite } from '../src/domain/historico.js';
import * as Pedido from '../src/app/pedido.js';

/** 10 × 10 m, só corte de grama (R$ 1/m² no padrão). */
const pedidoDeCem = () => ({
  ...Pedido.criarPedidoVazio(),
  partes: [{ forma: 'retangulo', medidas: [10, 10] }],
});

/** A tabela de hoje depois de um reajuste: corte a R$ 2/m². */
function configReajustada() {
  const config = criarConfigPadrao();
  config.servicos = config.servicos.map((servico) => (servico.id === 'corte' ? { ...servico, preco: 2 } : servico));
  return config;
}

describe('resumirPrecos', () => {
  it('guarda só o que muda o valor, sem telefone nem Pix', () => {
    const config = criarConfigPadrao();
    config.contato = { telefone: '(51) 99999-0000', pix: 'cris@pix.com' };
    const resumo = resumirPrecos(config);
    assert.deepEqual(resumo.contato, { telefone: '', pix: '' });
    assert.equal(resumo.valorMinimo, config.valorMinimo);
    assert.deepEqual(
      resumo.servicos.map((servico) => servico.id),
      config.servicos.map((servico) => servico.id),
    );
    assert.ok(resumo.catalogo.length < config.catalogo.length, 'itens sem preço nem custo ficam de fora');
  });

  it('volta igual depois de mesclarComPadrao (nada se perde no caminho)', () => {
    const config = configReajustada();
    config.catalogo = config.catalogo.map((item) => (item.id === 'agapanto' ? { ...item, preco: 15, custo: 9 } : item));
    const volta = mesclarComPadrao(JSON.parse(JSON.stringify(resumirPrecos(config))));
    assert.deepEqual({ ...volta, contato: config.contato }, config);
  });
});

describe('orçamento com os preços da época', () => {
  it('sem preços guardados, vale a tabela de hoje', () => {
    const resultado = calcularOrcamento(pedidoDeCem(), configReajustada());
    assert.equal(resultado.total, 200);
  });

  it('com preços guardados, reajustar a tabela não muda o valor', () => {
    const pedido = { ...pedidoDeCem(), precos: mesclarComPadrao(resumirPrecos(criarConfigPadrao())) };
    assert.equal(calcularOrcamento(pedido, configReajustada()).total, 100);
  });

  it('telefone e Pix são sempre os de hoje', () => {
    const hoje = criarConfigPadrao();
    hoje.contato = { telefone: '(51) 98888-0000', pix: 'novo@pix.com' };
    const pedido = { ...pedidoDeCem(), precos: mesclarComPadrao(resumirPrecos(criarConfigPadrao())) };
    assert.deepEqual(configParaOPedido(pedido, hoje).contato, hoje.contato);
  });
});

describe('preços no pedido', () => {
  it('comPrecosParaSalvar leva a tabela de hoje, ou a da época se o pedido já tinha', () => {
    const hoje = configReajustada();
    const novo = Pedido.comPrecosParaSalvar({ ...pedidoDeCem(), id: 'orc-1' }, hoje);
    assert.equal(novo.precos.servicos.find((servico) => servico.id === 'corte')?.preco, 2);

    const daEpoca = { ...pedidoDeCem(), id: 'orc-1', precos: mesclarComPadrao(resumirPrecos(criarConfigPadrao())) };
    const mantido = Pedido.comPrecosParaSalvar(daEpoca, hoje);
    assert.equal(mantido.precos.servicos.find((servico) => servico.id === 'corte')?.preco, 1);
  });

  it('o pedido salvo volta completo da normalização, e sem preços continua sem', () => {
    const salvo = Pedido.comPrecosParaSalvar({ ...pedidoDeCem(), id: 'orc-1' }, configReajustada());
    const volta = Pedido.normalizarPedido(JSON.parse(JSON.stringify(salvo)));
    assert.equal(calcularOrcamento(volta, criarConfigPadrao()).total, 200);
    assert.equal(Pedido.normalizarPedido({ ...pedidoDeCem() }).precos, null);
    assert.equal(Pedido.criarPedidoVazio().precos, null);
  });

  it('usarPrecosDeHoje tira os preços guardados sem mexer no original', () => {
    const congelado = { ...pedidoDeCem(), precos: mesclarComPadrao(resumirPrecos(criarConfigPadrao())) };
    const novo = Pedido.usarPrecosDeHoje(congelado);
    assert.equal(novo.precos, null);
    assert.ok(congelado.precos);
    assert.equal(calcularOrcamento(novo, configReajustada()).total, 200);
  });
});

describe('avisoDeLimite', () => {
  it('não avisa enquanto há folga', () => {
    assert.equal(avisoDeLimite(0), '');
    assert.equal(avisoDeLimite(LIMITE_DO_HISTORICO - 31), '');
  });

  it('perto do limite, diz quantos têm e que os mais antigos serão apagados', () => {
    const aviso = avisoDeLimite(LIMITE_DO_HISTORICO - 30);
    assert.match(aviso, /270 de 300/);
    assert.match(aviso, /mais antigos são apagados/);
  });

  it('no limite, avisa que salvar mais um apaga o mais antigo', () => {
    assert.match(avisoDeLimite(LIMITE_DO_HISTORICO), /cheio.*ao salvar mais um/);
  });
});
