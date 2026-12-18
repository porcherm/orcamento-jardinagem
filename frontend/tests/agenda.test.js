import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PERIODOS,
  agruparPorDia,
  atrasados,
  descreverHorario,
  diasComCompromisso,
  doDia,
  encontrarConflitos,
  marcarFeito,
  normalizarCompromisso,
  normalizarCompromissos,
  proximaDataPorOrcamento,
  proximos,
  salvarCompromisso,
  validarCompromisso,
} from '../src/domain/agenda.js';
import { montarGradeDoMes, somarDias, somarMeses } from '../src/domain/agenda-datas.js';
import { gerarIcs, linkDoGoogleAgenda, linkDaRota } from '../src/domain/agenda-exportar.js';
import { lembretesDevidos, registrarAvisados } from '../src/domain/lembretes.js';
import { marcarCompromissos, mesclarCompromissos, normalizarPendentes } from '../src/domain/sincronia.js';
import { renderizarCompromisso } from '../src/ui/componentes-agenda.js';
import { renderizarHistorico } from '../src/ui/componentes-salvos.js';

const novo = (extra = {}) => normalizarCompromisso({ id: 'a', data: '2026-03-10', titulo: 'Medir terreno', ...extra });

describe('normalizarCompromisso', () => {
  it('completa o que falta e usa o dia todo por padrão', () => {
    const c = novo();
    assert.equal(c.periodo, PERIODOS.DIA);
    assert.equal(c.dias, 1);
    assert.equal(c.orcamentoId, null);
    assert.equal(c.feito, false);
  });

  it('descarta quem não tem id ou data válida', () => {
    assert.equal(normalizarCompromisso({ data: '2026-03-10' }), null);
    assert.equal(normalizarCompromisso({ id: 'a', data: '2026-13-40' }), null);
    assert.equal(normalizarCompromisso(null), null);
  });

  it('horário exato sem hora válida vira dia todo', () => {
    assert.equal(novo({ periodo: 'hora', hora: '' }).periodo, PERIODOS.DIA);
    assert.equal(novo({ periodo: 'hora', hora: '25:00' }).periodo, PERIODOS.DIA);
    assert.equal(novo({ periodo: 'hora', hora: '14:30' }).hora, '14:30');
  });

  it('período desconhecido vira dia todo e limita os dias', () => {
    assert.equal(novo({ periodo: 'noite' }).periodo, PERIODOS.DIA);
    assert.equal(novo({ dias: 999 }).dias, 1);
    assert.equal(novo({ dias: 3 }).dias, 3);
  });

  it('usa o cliente como título quando falta o título', () => {
    assert.equal(novo({ titulo: '', cliente: 'Cliente Teste' }).titulo, 'Cliente Teste');
  });

  it('lista quebrada vira lista vazia e ordena pelo calendário', () => {
    assert.deepEqual(normalizarCompromissos('x'), []);
    const lista = normalizarCompromissos([
      { id: 'b', data: '2026-03-12', titulo: 'B' },
      { id: 'a', data: '2026-03-10', titulo: 'A' },
      { lixo: true },
    ]);
    assert.deepEqual(
      lista.map((item) => item.id),
      ['a', 'b'],
    );
  });
});

describe('validarCompromisso', () => {
  it('pede data, título (ou orçamento) e hora quando for horário exato', () => {
    assert.match(validarCompromisso({ titulo: 'x' }), /data/i);
    assert.match(validarCompromisso({ data: '2026-03-10' }), /o que/i);
    assert.match(validarCompromisso({ data: '2026-03-10', titulo: 'x', periodo: 'hora' }), /horário/i);
    assert.equal(validarCompromisso({ data: '2026-03-10', orcamentoId: 'o1' }), '');
  });
});

describe('conflitos', () => {
  const visita = novo({ id: 'v', periodo: 'hora', hora: '14:00', duracao: 60 });

  it('horários que se cruzam avisam, os que apenas encostam não', () => {
    const cruza = novo({ id: 'x', periodo: 'hora', hora: '14:30', duracao: 30 });
    const encosta = novo({ id: 'y', periodo: 'hora', hora: '15:00', duracao: 30 });
    assert.equal(encontrarConflitos([visita], cruza).length, 1);
    assert.equal(encontrarConflitos([visita], encosta).length, 0);
  });

  it('manhã cruza com horário da manhã e não com o da tarde', () => {
    const manha = novo({ id: 'm', periodo: 'manha' });
    assert.equal(encontrarConflitos([novo({ id: 'h', periodo: 'hora', hora: '09:00' })], manha).length, 1);
    assert.equal(encontrarConflitos([visita], manha).length, 0);
  });

  it('ignora concluídos e o próprio compromisso', () => {
    assert.equal(encontrarConflitos([{ ...visita, feito: true }], { ...visita, id: 'z' }).length, 0);
    assert.equal(encontrarConflitos([visita], visita).length, 0);
  });

  it('serviço de vários dias ocupa os dias seguintes', () => {
    const obra = novo({ id: 'o', dias: 3 });
    assert.equal(encontrarConflitos([obra], novo({ id: 'q', data: '2026-03-12', periodo: 'tarde' })).length, 1);
    assert.equal(encontrarConflitos([obra], novo({ id: 'r', data: '2026-03-13', periodo: 'tarde' })).length, 0);
  });
});

describe('lista da agenda', () => {
  const hoje = '2026-03-10';
  const lista = [
    novo({ id: 'passado', data: '2026-03-08' }),
    novo({ id: 'obra', data: '2026-03-09', dias: 3, orcamentoId: 'o1' }),
    novo({ id: 'futuro', data: '2026-03-15', orcamentoId: 'o1' }),
    novo({ id: 'feito', data: '2026-03-11', feito: true }),
  ];

  it('separa atrasados e próximos (obra em andamento ainda é próxima)', () => {
    assert.deepEqual(
      atrasados(lista, hoje).map((item) => item.id),
      ['passado'],
    );
    assert.deepEqual(
      proximos(lista, hoje).map((item) => item.id),
      ['obra', 'futuro'],
    );
  });

  it('acha o que acontece em um dia e ignora o concluído nos pontinhos', () => {
    assert.deepEqual(
      doDia(lista, '2026-03-11').map((item) => item.id),
      ['obra', 'feito'],
    );
    const pontos = diasComCompromisso(lista);
    assert.ok(pontos.has('2026-03-11'));
    assert.ok(!pontos.has('2026-03-16'));
  });

  it('agrupa pelo primeiro dia', () => {
    assert.equal(agruparPorDia(lista).length, 4);
  });

  it('próxima data por orçamento usa hoje para o que já começou', () => {
    assert.deepEqual(proximaDataPorOrcamento(lista, hoje), { o1: hoje });
  });

  it('salvar troca pelo mesmo id e marcar feito não mexe nos outros', () => {
    const trocada = salvarCompromisso(lista, { ...lista[0], titulo: 'Novo título' });
    assert.equal(trocada.length, lista.length);
    assert.equal(trocada.find((item) => item.id === 'passado').titulo, 'Novo título');
    const feitos = marcarFeito(lista, 'futuro', true, 5);
    assert.equal(feitos.find((item) => item.id === 'futuro').feito, true);
    assert.equal(feitos.find((item) => item.id === 'passado').feito, false);
  });

  it('descreve o horário', () => {
    assert.equal(descreverHorario(novo({ periodo: 'hora', hora: '14:00', duracao: 90 })), '14:00 às 15:30');
    assert.equal(descreverHorario(novo({ periodo: 'tarde' })), 'Tarde');
  });
});

describe('datas do mês', () => {
  it('soma dias e meses sem errar a virada', () => {
    assert.equal(somarDias('2026-02-28', 1), '2026-03-01');
    assert.equal(somarDias('2026-12-31', 1), '2027-01-01');
    assert.deepEqual(somarMeses({ ano: 2026, mes: 11 }, 1), { ano: 2027, mes: 0 });
    assert.deepEqual(somarMeses({ ano: 2026, mes: 0 }, -1), { ano: 2025, mes: 11 });
  });

  it('a grade do mês tem semanas completas', () => {
    const grade = montarGradeDoMes(2026, 2);
    assert.ok(grade.length >= 4 && grade.length <= 6);
    assert.ok(grade.every((semana) => semana.length === 7));
  });
});

describe('exportar', () => {
  const visita = novo({ periodo: 'hora', hora: '14:00', cliente: 'Cliente Teste', endereco: 'Rua Teste, 10' });

  it('link do Google Agenda leva título, datas e local', () => {
    const url = new URL(linkDoGoogleAgenda(visita));
    assert.equal(url.hostname, 'calendar.google.com');
    assert.equal(url.searchParams.get('text'), 'Medir terreno');
    assert.equal(url.searchParams.get('dates'), '20260310T140000/20260310T150000');
    assert.equal(url.searchParams.get('location'), 'Rua Teste, 10');
  });

  it('dia todo usa só a data, com o fim no dia seguinte', () => {
    const url = new URL(linkDoGoogleAgenda(novo()));
    assert.equal(url.searchParams.get('dates'), '20260310/20260311');
  });

  it('o .ics tem alarme, quebras CRLF e escapa vírgula e ponto e vírgula', () => {
    const ics = gerarIcs([novo({ titulo: 'Poda, adubo; limpeza' })], { agora: new Date(2026, 2, 1), antecedencia: 60 });
    assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
    assert.ok(ics.includes('BEGIN:VALARM'));
    assert.ok(ics.includes('Poda\\, adubo\\; limpeza'));
    assert.ok(ics.trimEnd().endsWith('END:VCALENDAR'));
  });

  it('a rota abre o Google Maps com o endereço', () => {
    assert.match(linkDaRota(visita), /google\.com\/maps\/dir\/.*Rua%20Teste/);
  });
});

describe('lembretes', () => {
  const visita = novo({ periodo: 'hora', hora: '14:00' });
  const opcoes = (agora, extra = {}) => ({ agora, antecedencia: 60, avisados: [], ...extra });

  it('avisa só dentro da janela de antecedência', () => {
    assert.equal(lembretesDevidos([visita], opcoes(new Date(2026, 2, 10, 12, 0))).length, 0);
    assert.equal(lembretesDevidos([visita], opcoes(new Date(2026, 2, 10, 13, 10))).length, 1);
    assert.equal(lembretesDevidos([visita], opcoes(new Date(2026, 2, 10, 15, 30))).length, 0);
  });

  it('não repete o aviso nem avisa o que já foi feito', () => {
    const agora = new Date(2026, 2, 10, 13, 30);
    const [lembrete] = lembretesDevidos([visita], opcoes(agora));
    assert.equal(lembretesDevidos([visita], opcoes(agora, { avisados: [lembrete.chave] })).length, 0);
    assert.equal(lembretesDevidos([{ ...visita, feito: true }], opcoes(agora)).length, 0);
  });

  it('remarcar faz o aviso valer de novo', () => {
    const agora = new Date(2026, 2, 11, 13, 30);
    const [antigo] = lembretesDevidos([visita], opcoes(new Date(2026, 2, 10, 13, 30)));
    const remarcada = { ...visita, data: '2026-03-11' };
    assert.equal(lembretesDevidos([remarcada], opcoes(agora, { avisados: [antigo.chave] })).length, 1);
  });

  it('guarda só os últimos avisados', () => {
    const muitos = Array.from({ length: 300 }, (_, i) => `k${i}`);
    assert.ok(registrarAvisados(muitos, ['novo']).length <= 200);
  });
});

describe('sincronia de compromissos', () => {
  it('marca os alterados como pendentes e mantém o que ainda não subiu', () => {
    const pendentes = marcarCompromissos(normalizarPendentes(null), ['a']);
    assert.ok(pendentes.compromissos.a);
    const local = [novo({ id: 'a', titulo: 'Local' })];
    const remoto = [novo({ id: 'a', titulo: 'Remoto' }), novo({ id: 'b' })];
    const junto = mesclarCompromissos(local, remoto, pendentes);
    assert.equal(junto.find((item) => item.id === 'a').titulo, 'Local');
    assert.ok(junto.some((item) => item.id === 'b'));
  });
});

describe('tela', () => {
  it('escapa o texto digitado no cartão do compromisso', () => {
    const html = renderizarCompromisso(novo({ titulo: '<img src=x onerror=alert(1)>' }), {
      hoje: '2026-03-10',
      conflitos: [],
    });
    assert.ok(!html.includes('<img src=x'));
    assert.ok(html.includes('&lt;img'));
  });

  it('o cartão do orçamento mostra a etiqueta Agendado e o botão Agendar', () => {
    const registro = {
      id: 'o1',
      cliente: 'Cliente Teste',
      total: 100,
      areaTotal: 10,
      salvoEm: 0,
      resumoDosServicos: '',
    };
    const sem = renderizarHistorico([registro], { idAtual: null, existeAlgumSalvo: true });
    assert.match(sem, /data-acao="agendar"/);
    assert.ok(!sem.includes('etiqueta agendado'));
    const com = renderizarHistorico([registro], {
      idAtual: null,
      existeAlgumSalvo: true,
      agendados: { o1: '2026-03-15' },
    });
    assert.match(com, /Agendado 15\/03/);
  });
});
