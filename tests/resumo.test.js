import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resumirMes, somarMeses } from '../src/domain/resumo.js';

const dia = (ano, mes, d = 10) => new Date(ano, mes, d, 12).getTime();
const DEZ = dia(2026, 11);
const NOV = dia(2026, 10);
const reg = (total, status, datas, criadoEm = DEZ) => ({ id: String(Math.random()), total, status, datas, criadoEm });

describe('resumirMes', () => {
  const historico = [
    reg(100, 'enviado', { salvo: DEZ, enviado: DEZ }),
    reg(200, 'aprovado', { salvo: DEZ, enviado: DEZ, aprovado: DEZ }),
    reg(300, 'feito', { salvo: DEZ, enviado: DEZ, aprovado: DEZ, feito: DEZ }),
    reg(400, 'pago', { salvo: NOV, enviado: NOV, aprovado: NOV, feito: NOV, pago: DEZ }, NOV),
    reg(50, 'salvo', { salvo: DEZ }),
  ];

  it('soma orçado, aprovado, recebido e a receber do mês certo', () => {
    const resumo = resumirMes(historico, 2026, 11);
    assert.deepEqual(resumo.orcado, { quantidade: 4, valor: 650 });
    assert.deepEqual(resumo.aprovado, { quantidade: 2, valor: 500 }); // o de 400 foi aprovado em novembro
    assert.deepEqual(resumo.recebido, { quantidade: 1, valor: 400 }); // pago em dezembro, criado em novembro
    assert.deepEqual(resumo.aReceber, { quantidade: 2, valor: 500 }); // aprovado + feito
    assert.equal(resumo.taxaDeAprovacao, 67); // 2 de 3 enviados criados em dezembro
  });

  it('mês sem nada fica zerado e sem taxa', () => {
    const resumo = resumirMes(historico, 2026, 0);
    assert.deepEqual(resumo.orcado, { quantidade: 0, valor: 0 });
    assert.equal(resumo.taxaDeAprovacao, null);
  });

  it('quem pulou direto para pago conta como aprovado na data mais próxima', () => {
    const pulou = [reg(80, 'pago', { salvo: DEZ, pago: DEZ })];
    assert.deepEqual(resumirMes(pulou, 2026, 11).aprovado, { quantidade: 1, valor: 80 });
  });

  it('soma centavos sem erro de ponto flutuante', () => {
    const lista = [reg(0.1, 'salvo', {}), reg(0.2, 'salvo', {})];
    assert.equal(resumirMes(lista, 2026, 11).orcado.valor, 0.3);
  });
});

describe('somarMeses', () => {
  it('vira o ano nos dois sentidos', () => {
    assert.deepEqual(somarMeses({ ano: 2026, mes: 11 }, 1), { ano: 2027, mes: 0 });
    assert.deepEqual(somarMeses({ ano: 2026, mes: 0 }, -1), { ano: 2025, mes: 11 });
  });
});
