/**
 * Testa backend/firestore.rules no emulador do Firestore: cada conta só acessa os próprios dados,
 * e só no formato que o app grava. Quem lê isto: se um teste falhar, a regra ficou frouxa (ou rígida demais).
 *
 * Rodar: npm run test:regras  (precisa do Java; o emulador sobe e desce sozinho)
 */
import { after, before, beforeEach, describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';

const REGRAS = resolve(import.meta.dirname, '..', 'firestore.rules');
const LIMITE = 100000;

/** @type {import('@firebase/rules-unit-testing').RulesTestEnvironment} */
let ambiente;

before(async () => {
  ambiente = await initializeTestEnvironment({
    projectId: 'demo-orcamento-jardinagem',
    firestore: { rules: readFileSync(REGRAS, 'utf8') },
  });
});

after(async () => {
  await ambiente?.cleanup();
});

beforeEach(async () => {
  await ambiente.clearFirestore();
});

const comoDono = () => ambiente.authenticatedContext('maria').firestore();
const comoOutra = () => ambiente.authenticatedContext('joana').firestore();
const semLogin = () => ambiente.unauthenticatedContext().firestore();
const documento = (banco, ...caminho) => doc(banco, 'usuarios', 'maria', ...caminho);

/** O que o app grava: { json: "<texto>" }. */
const doApp = (valor = { qualquer: 'coisa' }) => ({ json: JSON.stringify(valor) });

/** Os três lugares onde o app grava. Só a configuração não pode ser apagada (as regras não liberam `delete` ali). */
const LUGARES = [
  ['orçamento', ['orcamentos', 'orc-1'], true],
  ['compromisso da agenda', ['compromissos', 'cmp-1'], true],
  ['preços e configurações', ['dados', 'config'], false],
];

for (const [nome, caminho, podeApagar] of LUGARES) {
  describe(`${nome} (usuarios/maria/${caminho.join('/')})`, () => {
    it('a dona lê, grava e troca (e apaga, onde as regras deixam)', async () => {
      const banco = comoDono();
      await assertSucceeds(setDoc(documento(banco, ...caminho), doApp()));
      await assertSucceeds(setDoc(documento(banco, ...caminho), doApp({ outro: 1 })));
      await assertSucceeds(getDoc(documento(banco, ...caminho)));
      const apagar = deleteDoc(documento(banco, ...caminho));
      await (podeApagar ? assertSucceeds(apagar) : assertFails(apagar));
    });

    it('outra conta não lê, não grava e não apaga', async () => {
      await ambiente.withSecurityRulesDisabled((contexto) =>
        setDoc(documento(contexto.firestore(), ...caminho), doApp()),
      );
      const banco = comoOutra();
      await assertFails(getDoc(documento(banco, ...caminho)));
      await assertFails(setDoc(documento(banco, ...caminho), doApp()));
      await assertFails(deleteDoc(documento(banco, ...caminho)));
    });

    it('quem não entrou não acessa nada', async () => {
      const banco = semLogin();
      await assertFails(getDoc(documento(banco, ...caminho)));
      await assertFails(setDoc(documento(banco, ...caminho), doApp()));
    });

    it('só aceita o formato do app: { json: texto } com menos de 100 mil caracteres', async () => {
      const banco = comoDono();
      await assertFails(setDoc(documento(banco, ...caminho), { json: JSON.stringify('x'), extra: 1 }));
      await assertFails(setDoc(documento(banco, ...caminho), { json: { nao: 'texto' } }));
      await assertFails(setDoc(documento(banco, ...caminho), { outraChave: 'x' }));
      await assertFails(setDoc(documento(banco, ...caminho), { json: 'x'.repeat(LIMITE) }));
      await assertSucceeds(setDoc(documento(banco, ...caminho), { json: 'x'.repeat(LIMITE - 1) }));
    });
  });
}

describe('o que não está liberado', () => {
  it('nem a dona grava fora dos três lugares do app', async () => {
    const banco = comoDono();
    await assertFails(setDoc(documento(banco, 'segredos', 'x'), doApp()));
    await assertFails(setDoc(documento(banco, 'dados', 'outro'), doApp()));
    await assertFails(setDoc(doc(banco, 'usuarios', 'maria'), doApp()));
    await assertFails(setDoc(doc(banco, 'qualquer-coisa', 'x'), doApp()));
  });

  it('ninguém lê a pasta de outra conta nem a raiz do banco', async () => {
    const banco = comoOutra();
    await assertFails(getDoc(doc(banco, 'usuarios', 'maria')));
    await assertFails(getDoc(doc(banco, 'qualquer-coisa', 'x')));
  });
});
