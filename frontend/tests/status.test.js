import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { STATUS, marcarComoEnviado, mudarStatus, proximaAcao } from '../src/domain/status.js';

const registro = (status = STATUS.SALVO, datas = { salvo: 1 }) => ({ id: 'a', status, datas });

describe('status do orçamento', () => {
  it('cada status tem uma próxima ação, menos o pago', () => {
    assert.deepEqual(proximaAcao(STATUS.SALVO), { status: STATUS.ENVIADO, rotulo: 'Marcar como enviado' });
    assert.deepEqual(proximaAcao(STATUS.ENVIADO), { status: STATUS.APROVADO, rotulo: 'Cliente aprovou' });
    assert.deepEqual(proximaAcao(STATUS.FEITO), { status: STATUS.PAGO, rotulo: 'Recebi o pagamento' });
    assert.equal(proximaAcao(STATUS.PAGO), null);
  });

  it('mudar de status anota a data e não mexe no original', () => {
    const original = registro();
    const aprovado = mudarStatus(original, STATUS.APROVADO, 50);
    assert.equal(aprovado.status, STATUS.APROVADO);
    assert.deepEqual(aprovado.datas, { salvo: 1, aprovado: 50 });
    assert.equal(original.status, STATUS.SALVO);
  });

  it('voltar um status apaga as datas que vêm depois', () => {
    const pago = registro(STATUS.PAGO, { salvo: 1, enviado: 2, aprovado: 3, feito: 4, pago: 5 });
    assert.deepEqual(mudarStatus(pago, STATUS.ENVIADO, 9).datas, { salvo: 1, enviado: 9 });
  });

  it('status desconhecido ou igual não muda nada', () => {
    const original = registro();
    assert.equal(mudarStatus(original, 'cancelado'), original);
    assert.equal(mudarStatus(original, STATUS.SALVO), original);
  });

  it('copiar/enviar marca como enviado, mas não faz um aprovado voltar', () => {
    assert.equal(marcarComoEnviado(registro(), 7).status, STATUS.ENVIADO);
    const aprovado = registro(STATUS.APROVADO);
    assert.equal(marcarComoEnviado(aprovado), aprovado);
  });
});
