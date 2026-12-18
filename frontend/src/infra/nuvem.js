/**
 * Dados da conta no Cloud Firestore, em usuarios/{uid}. Quem pode ler e gravar
 * é decidido no servidor pelo arquivo firestore.rules, não por este código.
 *
 * Cada documento guarda o objeto como texto JSON: o Firestore não aceita
 * listas dentro de listas, e o app já valida o que lê de volta.
 */

const paraDocumento = (valor) => ({ json: JSON.stringify(valor) });

function deDocumento(dados) {
  try {
    return JSON.parse(dados.json);
  } catch {
    return null;
  }
}

/**
 * Só entrega o que o servidor confirmou: a lista vinda da memória, sem internet,
 * pode estar incompleta e apagaria orçamentos do aparelho.
 *
 * @param {any} firestore  biblioteca firebase-firestore
 * @param {any} banco
 * @param {string} uid
 * @returns {import('../app/sincronizador.js').Nuvem}
 */
export function criarNuvem(firestore, banco, uid) {
  const { collection, doc, setDoc, deleteDoc, onSnapshot } = firestore;
  const orcamento = (id) => doc(banco, 'usuarios', uid, 'orcamentos', id);
  const compromisso = (id) => doc(banco, 'usuarios', uid, 'compromissos', id);
  const config = doc(banco, 'usuarios', uid, 'dados', 'config');
  const escutar = (referencia, aoReceber, aoFalhar) =>
    onSnapshot(
      referencia,
      { includeMetadataChanges: true },
      (foto) => {
        if (!foto.metadata.fromCache) aoReceber(foto);
      },
      aoFalhar,
    );

  return {
    escutarOrcamentos: (aoReceber, aoFalhar) =>
      escutar(
        collection(banco, 'usuarios', uid, 'orcamentos'),
        (foto) => aoReceber(foto.docs.map((item) => deDocumento(item.data()))),
        aoFalhar,
      ),
    escutarCompromissos: (aoReceber, aoFalhar) =>
      escutar(
        collection(banco, 'usuarios', uid, 'compromissos'),
        (foto) => aoReceber(foto.docs.map((item) => deDocumento(item.data()))),
        aoFalhar,
      ),
    escutarConfig: (aoReceber, aoFalhar) =>
      escutar(
        config,
        (foto) => {
          if (!foto.metadata.hasPendingWrites) aoReceber(foto.exists() ? deDocumento(foto.data()) : null);
        },
        aoFalhar,
      ),
    salvarOrcamento: (registro) => setDoc(orcamento(registro.id), paraDocumento(registro)),
    apagarOrcamento: (id) => deleteDoc(orcamento(id)),
    salvarCompromisso: (item) => setDoc(compromisso(item.id), paraDocumento(item)),
    apagarCompromisso: (id) => deleteDoc(compromisso(id)),
    salvarConfig: (valor) => setDoc(config, paraDocumento(valor)),
  };
}
